import { Liquid } from './mascotte/liquid.js';
import { lire, periodes, jour, heure, duree, instant, plus, lundi, total, distance, repos, questions } from './logique.js';
import { rapport } from './rapport.js';
const $ = id => document.getElementById(id);
const DEPOT = 'raul159951-collab/mes-heures-donnees', URL_ISSUES = `https://api.github.com/repos/${DEPOT}/issues`;
const lu = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
let cle = localStorage.getItem('heures-cle') || '', pointages = lu('heures-cache', []), mois = jour(Date.now()).slice(0, 7), edite = null, occupe = false, aJour = false;

async function api(url, options = {}, k = cle) {
  let r;
  try { r = await fetch(url, { cache: 'no-store', ...options, headers: { Authorization: `Bearer ${k}`, Accept: 'application/vnd.github+json' } }); }
  catch { throw Error('Pas de réseau'); }
  if (!r.ok) throw Error(r.status === 401 ? 'Clé refusée' : r.status === 404 ? 'Dépôt introuvable avec cette clé' : r.status === 403 ? 'Clé sans accès aux issues' : `Erreur GitHub ${r.status}`);
  return r.json();
}
const creer = (type, t) => api(URL_ISSUES, { method: 'POST', body: JSON.stringify({ title: { a: 'arrivee', d: 'depart', r: 'repos' }[type], body: new Date(t).toISOString() }) });
const modifier = (id, x) => api(`${URL_ISSUES}/${id}`, { method: 'PATCH', body: JSON.stringify(x) });
const garder = () => localStorage.setItem('heures-cache', JSON.stringify(pointages));
const noter = i => { const p = lire(i); pointages = pointages.filter(x => x.id !== i.number); if (p && i.state === 'open') pointages.push(p); garder(); };

// ponytail: relit tout à chaque ouverture, une page par ~50 jours de travail ; passer à ?since= si ça devient lent
async function charger() {
  if (!cle || occupe) return;
  occupe = true;
  try {
    const l = [];
    for (let p = 1, n = 100; n === 100; p++) { const x = await api(`${URL_ISSUES}?state=open&per_page=100&page=${p}`); n = x.length; l.push(...x); }
    pointages = l.map(lire).filter(Boolean); garder(); aJour = true; $('message').textContent = '';
  } catch (e) { $('message').textContent = e.message; }
  occupe = false; afficher();
}

const el = (tag, props = {}, ...enfants) => { const e = Object.assign(document.createElement(tag), props); e.append(...enfants); return e; };
const nom = (j, o) => new Date(`${j}T12:00:00`).toLocaleDateString('fr-FR', o);
const lisible = d => d.replace(/^\S/, c => c.toUpperCase());
let choisi = jour(Date.now()), dernierPointage = null;
let affiche = '', minute = 0;
function compter() {   // grand compteur, à la seconde ; le reste de l'écran suit à chaque minute
  const t = Date.now(), auj = jour(t), l = periodes(pointages, t), d = l.at(-1), ms = d?.encours && d.jour !== auj ? d.duree : total(l.filter(p => p.jour === auj));
  const [h, , m] = duree(ms).split(' '), s = String(Math.floor(ms / 1000) % 60).padStart(2, '0');
  if (affiche !== (affiche = h + m + s)) $('compteur').replaceChildren(h, el('small', { textContent: 'h' }), m, el('small', { className: 'sec60', textContent: s }));
  if (minute !== (minute = Math.floor(ms / 6e4) + auj)) afficher();
}

function afficher() {
  const t = Date.now(), auj = jour(t), l = periodes(pointages, t), de = j => l.filter(p => p.jour === j), dernier = l.at(-1), actif = !!dernier?.encours;
  const libres = repos(pointages), somme = x => total(l.filter(p => lundi(p.jour) === x));
  document.body.classList.toggle('actif', actif);
  compter();
  $('pointer').textContent = actif ? 'Partir' : 'Arriver';
  const etat = actif ? `Au travail depuis ${heure(dernier.a.t)}` : dernier?.d && jour(dernier.d.t) === auj ? `Parti à ${heure(dernier.d.t)}` : lisible(nom(auj, { weekday: 'long', day: 'numeric', month: 'long' }));
  $('sous').textContent = `${etat}\n${duree(somme(lundi(auj)))} cette semaine`;

  demander();

  $('nommois').textContent = lisible(nom(mois + '-01', { month: 'long', year: 'numeric' })); $('apres').disabled = mois >= auj.slice(0, 7);
  $('tmois').textContent = duree(total(l.filter(p => p.jour.startsWith(mois))));
  const cases = ['L', 'M', 'M', 'J', 'V', 'S', 'D', 'Total'].map(x => el('span', { className: 'nomj', textContent: x }));
  for (let x = lundi(mois + '-01'); x.slice(0, 7) <= mois; x = plus(x, 7)) {
    for (let i = 0; i < 7; i++) {
      const j = plus(x, i), ps = de(j), d = total(ps), manque = ps.some(p => p.manque);
      const b = el('button', { className: (d || manque || ps.length ? 'plein' : '') + (j.startsWith(mois) ? '' : ' autre'), disabled: j > auj, onclick: () => { choisi = j; afficher(); } }, el('b', { textContent: +j.slice(8) }), el('small', { className: manque ? 'manque' : '', textContent: manque ? 'oubli' : d ? duree(d).replace(' h ', ':') : !ps.length && libres.has(j) ? 'repos' : '' }));
      b.dataset.j = j; b.setAttribute('aria-pressed', j === choisi); b.setAttribute('aria-label', `${nom(j, { weekday: 'long', day: 'numeric', month: 'long' })}, ${duree(d)}${manque ? ', oubli' : ''}`); cases.push(b);
    }
    cases.push(el('span', { className: 'somme', textContent: somme(x) ? duree(somme(x)).replace(' h ', ':') : '' }));
  }
  const foyer = document.activeElement?.dataset?.j; $('grille').replaceChildren(...cases); if (foyer) $('grille').querySelector(`[data-j="${foyer}"]`)?.focus({ preventScroll: true });

  $('chome').hidden = de(choisi).length ? !de(choisi).some(p => p.manque) : libres.has(choisi);
  $('nomjour').textContent = lisible(nom(choisi, { weekday: 'long', day: 'numeric', month: 'long' })); $('tojour').textContent = de(choisi).length ? duree(total(de(choisi))) : '';
  $('plages').replaceChildren(...(de(choisi).length ? de(choisi).map(p => el('p', { className: p.manque ? 'manque' : '' }, el('span', { textContent: p.encours ? `Depuis ${heure(p.a.t)}` : p.manque ? (p.a ? `Arrivé à ${heure(p.a.t)}, départ oublié` : `Parti à ${heure(p.d.t)}, arrivée oubliée`) : `${heure(p.a.t)} à ${heure(p.d.t)}` }), el('span', { textContent: p.manque ? '' : duree(p.duree) }))) : [el('p', { textContent: libres.has(choisi) ? 'Repos' : 'Aucune heure' })]));
}
$('corriger').onclick = () => ouvrir(choisi);

// La mascotte (module de Raul, non modifié) : elle réagit aux pointages et au doigt
const REACTIONS = ['hello', 'laugh', 'love', 'surprise', 'curious', 'shy', 'happy', 'thinking', 'impatient', 'sulk'];
// la fenêtre prend le focus elle-même, sinon l'iPhone encadre son premier lien
const montrer = id => { $(id).showModal(); $(id).focus(); };
const mascotte = new Liquid('#mascotte', { size: 168, shadow: false, colors: {} });
Object.assign(mascotte.canvas, { width: 1280, height: 720 }); mascotte.ctx.scale(2, 2); mascotte.ctx.imageSmoothingQuality = 'high';   // écran Retina
Object.assign(mascotte.off, { width: 640, height: 360 }); mascotte.im = mascotte.g.createImageData(640, 360);
mascotte.root.setAttribute('aria-label', 'Mascotte'); mascotte.play('loading'); mascotte.blend = 1;
let retour, tour = 0;
const calme = () => { const h = new Date().getHours(); return !document.body.classList.contains('actif') && (h >= 22 || h < 6) ? 'sleep' : 'idle'; };
const reagir = (nom, ms = 3200) => { clearTimeout(retour); mascotte.play(nom, { autoReturn: false }); if (ms) retour = setTimeout(() => question ? parler() : mascotte.play(calme()), ms); };
mascotte.canvas.addEventListener('pointerup', () => { if (mascotte.animation === 'hello') reagir(REACTIONS[tour++ % REACTIONS.length]); else reagir('happy', 2600); });
new IntersectionObserver(([e]) => e.isIntersecting ? mascotte.resume() : mascotte.pause()).observe($('mascotte'));

// Elle demande ce qui manque, un jour à la fois, dans sa propre bulle
let question = null, dite = '', repond = false;
const jourLong = j => nom(j, { weekday: 'long', day: 'numeric', month: 'long' });
const duJour = j => periodes(pointages, Date.now()).filter(p => p.jour === j);
const vides = () => questions(pointages, Date.now()).filter(x => x.type === 'jour').map(x => x.j);
const parler = () => { clearTimeout(retour); mascotte.speak(question.texte, { charsPerSecond: 40, actions: question.actions }); };
function demander() {
  const q = aJour && cle ? questions(pointages, Date.now())[0] : null; question = null;
  if (q) {
    const quand = jourLong(q.j).replace(/ (?=\S+$)/, '\u00a0'), seul = duJour(q.j).find(p => p.manque), n = vides().length;
    question = { j: q.j, ...(q.type === 'jour'
      ? { texte: `Tu as travaillé ${quand}\u00a0?`, actions: [{ id: 'non', label: 'Non' }, { id: 'oui', label: 'Oui' }, ...(n > 1 ? [{ id: 'aucun', label: `Non, aucun des ${n} jours` }] : [])] }
      : { texte: seul.a ? `Arrivé à ${heure(seul.a.t)} ${quand}, tu es parti à quelle heure ?` : `Parti à ${heure(seul.d.t)} ${quand}, tu étais arrivé à quelle heure ?`, actions: [{ id: 'non', label: 'Pas travaillé' }, { id: 'oui', label: 'Mettre l’heure' }] }) };
  }
  const x = JSON.stringify(question); if (x === dite || document.body.classList.contains('charge')) return;
  dite = x; if (question) parler(); else if (mascotte.isSpeaking) reagir('happy', 2600);
}
// la bulle prend sa place : le reste de l'écran descend
const bulle = document.querySelector('.liquid-speech-bubble');
new ResizeObserver(() => { const h = bulle.offsetHeight; $('mascotte').style.setProperty('--parle', h ? '64px' : '0px'); $('mascotte').style.height = h ? `${64 + 108 - 181 + 215 + h + 24}px` : ''; }).observe(bulle);
// « pas travaillé » efface le pointage resté seul et garde les vraies heures ; s'il n'y en a pas, le jour est noté en repos
const reposer = async js => {
  if (repond) return; repond = true; $('chome').disabled = true; $('message').textContent = '';
  try { for (const j of js) { const ps = duJour(j), seuls = ps.filter(p => p.manque); if (seuls.length === ps.length) noter(await creer('r', instant(j, '12:00'))); for (const id of seuls.flatMap(p => p.ids)) noter(await modifier(id, { state: 'closed' })); } }
  catch (x) { reagir('error'); $('message').textContent = x.message; }
  repond = false; $('chome').disabled = false; afficher();
};
$('chome').onclick = () => reposer([choisi]);
$('mascotte').addEventListener('liquid:action', ({ detail: { id } }) => { if (question) id === 'oui' ? ouvrir(question.j, true) : reposer(id === 'aucun' ? vides() : [question.j]); });

// Rapport du mois affiché
const logo = fetch('oomi.svg').then(r => r.text()).then(t => t.match(/ d="([^"]+)"/)[1]);
$('rapport').onclick = () => {
  const l = periodes(pointages, Date.now()), q = questions(pointages, Date.now()).filter(x => x.j.startsWith(mois));
  $('titrerap').textContent = lisible(nom(mois + '-01', { month: 'long', year: 'numeric' })); $('totalrap').textContent = duree(total(l.filter(p => p.jour.startsWith(mois))));
  $('erap').textContent = q.length ? `À compléter : ${q.map(x => +x.j.slice(8)).reverse().join(', ')} ${nom(mois + '-01', { month: 'long' })}` : '';
  $('personne').value = localStorage.getItem('heures-nom') ?? ''; montrer('drap');
};
$('frap').onsubmit = async e => {
  e.preventDefault(); const n = $('personne').value.trim(); localStorage.setItem('heures-nom', n);
  let trace; try { trace = await logo; } catch { $('erap').textContent = 'Logo introuvable, rouvre l’app'; return; }
  const f = new File([rapport(mois, n, periodes(pointages, Date.now()), repos(pointages), trace)], `Heures ${mois}.pdf`, { type: 'application/pdf' });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch (x) { if (x.name !== 'AbortError') { $('erap').textContent = 'Partage impossible'; return; } } }
  else { const u = URL.createObjectURL(f); el('a', { href: u, download: f.name }).click(); setTimeout(() => URL.revokeObjectURL(u), 6e4); }
  $('drap').close();
};

// Lieu de travail : gardé seulement sur ce téléphone. Le déclenchement écran éteint reste dans Raccourcis.
const TUILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', CERCLE = { color: '#fff', weight: 2, fillColor: '#fff', fillOpacity: .14, interactive: false };
const metres = m => m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`;
let lieu = lu('heures-lieu', null), mini, grande, cercle, ici = null;
const fond = (id, o) => { const c = L.map(id, { zoomControl: false, ...o }); c.attributionControl.setPrefix(false); L.tileLayer(TUILES, { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(c); return c; };
function montrerLieu() {
  $('placer').textContent = lieu ? 'Modifier' : 'Placer mon travail'; $('rrayon').textContent = lieu ? metres(lieu.rayon) : '';
  mini ??= fond('minicarte', { dragging: false, touchZoom: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, tapHold: false });
  mini.eachLayer(x => { if (!(x instanceof L.TileLayer)) x.remove(); });
  if (lieu) {
    const c = L.circle(lieu.pos, { ...CERCLE, radius: lieu.rayon }).addTo(mini.setView(lieu.pos, 15, { animate: false })); mini.fitBounds(c.getBounds(), { padding: [16, 16], animate: false });
    L.marker(lieu.pos, { interactive: false, icon: L.divIcon({ className: 'epingle', iconSize: [30, 30], iconAnchor: [15, 29], html: $('epingle').innerHTML.replace(/^/, '<svg viewBox="0 0 24 24">') + '</svg>' }) }).addTo(mini);
    if (ici) L.circleMarker(ici, { radius: 6, color: '#fff', weight: 3, fillColor: '#4d8dff', fillOpacity: 1, interactive: false }).addTo(mini);
  } else mini.setView([50.64, 4.67], 7, { animate: false });
  const d = lieu && ici ? distance(ici, lieu.pos) : null;
  $('zone').hidden = d === null; $('zone').classList.toggle('dedans', d !== null && d <= lieu?.rayon); $('zone').textContent = d === null ? '' : d <= lieu.rayon ? 'Dans la zone' : `À ${metres(d)}`;
}
const situer = () => new Promise((ok, non) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => { ici = [p.coords.latitude, p.coords.longitude]; localStorage.setItem('heures-geo', '1'); ok(ici); }, e => non(Error(e.code === 1 ? 'Position refusée dans les réglages de l’iPhone' : 'Position introuvable')), { enableHighAccuracy: true, timeout: 12e3, maximumAge: 6e4 }) : non(Error('Position indisponible')));
const suivre = () => { if (lieu && localStorage.getItem('heures-geo')) situer().then(montrerLieu, () => {}); };
const rayonner = () => { cercle.setLatLng(grande.getCenter()).setRadius(+$('rayon').value); $('vrayon').textContent = metres(+$('rayon').value); };
function choisirLieu() {
  $('elieu').textContent = ''; $('rayon').value = lieu?.rayon ?? 150; montrer('dlieu');
  if (!grande) { grande = fond('carte', {}); grande.setView([50.64, 4.67], 7); cercle = L.circle([50.64, 4.67], { ...CERCLE, radius: 150 }).addTo(grande); grande.on('move', rayonner); }
  grande.invalidateSize(); if (lieu) grande.setView(lieu.pos, 16, { animate: false }); rayonner();
}
$('placer').onclick = choisirLieu; $('rayon').oninput = rayonner;
$('moi').onclick = async () => { $('elieu').textContent = ''; $('moi').disabled = true; try { grande.setView(await situer(), 17); } catch (x) { $('elieu').textContent = x.message; } $('moi').disabled = false; };
$('fadresse').onsubmit = async e => {
  e.preventDefault(); $('adresse').blur(); $('elieu').textContent = ''; const b = $('fadresse').lastElementChild; b.disabled = true;
  const q = $('adresse').value.replace(/,/g, ', ').replace(/(\d)(?=\p{L}{2})/gu, '$1 ');   // « 47,9420Erpe » collé sans espaces
  try {
    const r = await fetch('https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ format: 'jsonv2', limit: 1, 'accept-language': 'fr', q })); if (!r.ok) throw 0;
    const [x] = await r.json(); if (x) grande.setView([+x.lat, +x.lon], 17, { animate: false }); else $('elieu').textContent = 'Adresse introuvable';
  } catch { $('elieu').textContent = 'Recherche impossible, réessaie'; }
  b.disabled = false;
};
$('confirmer').onclick = () => {
  if (grande.getZoom() < 14) { $('elieu').textContent = 'Zoome sur ton travail'; return; }
  const c = grande.getCenter(); lieu = { pos: [c.lat, c.lng], rayon: +$('rayon').value }; localStorage.setItem('heures-lieu', JSON.stringify(lieu)); $('dlieu').close(); montrerLieu(); reagir('success');
};

function ligne(p) {
  const champ = (n, x) => { const i = el('input', { type: 'time', value: x ? heure(x.t) : '' }); i.setAttribute('aria-label', n); return i; };
  const r = el('div', { className: 'ligne' }), sup = el('button', { type: 'button', className: 'icone', onclick: () => { r.p ? (r.hidden = true) : r.remove(); } });
  sup.setAttribute('aria-label', 'Supprimer'); sup.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>';
  r.p = p; r.append(champ('Arrivée', p?.a), champ('Départ', p?.d), sup); return r;
}
function ouvrir(j, habitude) {
  edite = j; const tous = periodes(pointages, Date.now()), l = tous.filter(p => p.jour === j);
  $('titrejour').textContent = lisible(nom(j, { weekday: 'long', day: 'numeric', month: 'long' })); $('tjour').textContent = duree(total(l)); $('ejour').textContent = '';
  $('lignes').replaceChildren(...(l.length ? l : [null]).map(ligne));
  const modele = habitude && !l.length && tous.findLast(p => p.d && !p.manque && p.jour < j);   // jour oublié : on propose l'horaire du dernier jour travaillé
  if (modele) $('lignes').replaceChildren(...tous.filter(p => p.jour === modele.jour && p.a && p.d).map(p => { const r = ligne(null), [a, d] = r.querySelectorAll('input'); a.value = heure(p.a.t); d.value = heure(p.d.t); return r; }));
  $('tjour').hidden = !!modele; montrer('djour');
}
$('ajouter').onclick = () => $('lignes').append(ligne(null));
$('fjour').onsubmit = async e => {
  e.preventDefault(); const b = e.submitter, actions = [];
  try {
    for (const r of $('lignes').children) {
      const p = r.p, [a, d] = [...r.querySelectorAll('input')].map(i => i.value);
      if (r.hidden) { p.ids.forEach(id => actions.push(() => modifier(id, { state: 'closed' }))); continue; }
      if (!p && !a && !d) continue;
      if (!a) throw Error('Il manque l’arrivée');
      if (!d && !p?.encours) throw Error('Il manque le départ');
      const ta = instant(edite, a); let td = d ? instant(edite, d) : null;
      if (td !== null && td <= ta) td = instant(plus(edite, 1), d);   // fini après minuit
      if (td !== null && td - ta >= 16 * 36e5) throw Error('Le départ est avant l’arrivée');
      if (Math.max(ta, td ?? 0) > Date.now() + 6e4) throw Error('Heure dans le futur');
      for (const [type, avant, t, h] of [['a', p?.a, ta, a], ['d', p?.d, td, d]]) {
        if (t === null || (avant && heure(avant.t) === h && jour(avant.t) === jour(t))) continue;
        actions.push(() => avant ? modifier(avant.id, { body: new Date(t).toISOString() }) : creer(type, t));
      }
    }
    b.disabled = true;
    for (const f of actions) noter(await f());
    $('djour').close();
  } catch (x) { $('ejour').textContent = x.message; }
  b.disabled = false; afficher();
};
$('pointer').onclick = async e => {
  const b = e.currentTarget, type = document.body.classList.contains('actif') ? 'd' : 'a';
  b.disabled = true; $('message').textContent = ''; reagir('loading', 0);
  try {
    const i = await creer(type, Date.now()); noter(i); dernierPointage = i.number; choisi = jour(Date.now()); mois = choisi.slice(0, 7); afficher();
    const l = periodes(pointages, Date.now()), auj = jour(Date.now());
    $('titrefait').textContent = type === 'a' ? 'Arrivée enregistrée' : 'Départ enregistré'; $('heurefait').textContent = heure(lire(i).t);
    $('bilan').textContent = `${duree(total(l.filter(p => p.jour === auj)))} aujourd’hui\n${duree(total(l.filter(p => lundi(p.jour) === lundi(auj))))} cette semaine`;
    $('annuler').textContent = 'Annuler ce pointage'; montrer('dfait'); reagir('success', 0); $('dfait').onclose = () => reagir(type === 'a' ? 'happy' : 'hello');
  } catch (x) { reagir('error'); $('message').textContent = `${x.message}, heure non enregistrée`; }
  b.disabled = false;
};
$('annuler').onclick = async e => {
  e.target.disabled = true;
  try { noter(await modifier(dernierPointage, { state: 'closed' })); $('dfait').close(); } catch (x) { e.target.textContent = x.message; }
  e.target.disabled = false; afficher();
};
const changer = n => { const [a, m] = mois.split('-').map(Number); mois = jour(new Date(a, m - 1 + n, 1)).slice(0, 7); afficher(); };
$('avant').onclick = () => changer(-1); $('apres').onclick = () => changer(1);

const reglages = () => { $('fermereg').hidden = !cle; $('curl').disabled = $('cauth').disabled = !cle; if (!$('dreg').open) montrer('dreg'); };
$('reglages').onclick = reglages;
$('dreg').oncancel = e => { if (!cle) e.preventDefault(); };
document.querySelectorAll('[data-fermer]').forEach(b => b.onclick = () => b.closest('dialog').close());
$('fcle').onsubmit = async e => {
  e.preventDefault(); const k = $('cle').value.trim(), m = $('ecle'); m.className = ''; m.textContent = '';
  try {
    if (!/^[\w-]+$/.test(k)) throw Error('Clé vide ou mal copiée');
    const d = await api(`https://api.github.com/repos/${DEPOT}`, {}, k);
    if (!d.private) throw Error('Ce dépôt est public, il doit être privé');
    await api(`${URL_ISSUES}?per_page=1`, {}, k);
    cle = k; localStorage.setItem('heures-cle', k); $('cle').value = ''; m.className = 'ok'; m.textContent = 'Relié'; reglages(); charger();
  } catch (x) { m.textContent = x.message; }
};
const copier = (b, f) => b.onclick = async () => { const n = b.textContent; try { await navigator.clipboard.writeText(f()); b.textContent = 'Copié'; } catch { b.textContent = 'Copie refusée'; } setTimeout(() => b.textContent = n, 1500); };
copier($('curl'), () => URL_ISSUES); copier($('cauth'), () => `Bearer ${cle}`);

// Ouverture : cinq points pendant la lecture des heures, puis elle se reforme et l'écran apparaît
$('app').hidden = false; afficher(); montrerLieu();
await Promise.all([Promise.race([charger(), new Promise(f => setTimeout(f, 6000))]), new Promise(f => setTimeout(f, 1500))]);
document.body.classList.remove('charge'); reagir('happy', 2600); dite = JSON.stringify(question); suivre(); if (!cle) setTimeout(reglages, 1500);
setInterval(compter, 250); document.addEventListener('visibilitychange', () => { if (!document.hidden) { charger(); suivre(); } });
navigator.serviceWorker?.register('sw.js'); navigator.storage?.persist?.();
