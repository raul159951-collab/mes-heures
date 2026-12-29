import { Liquid } from './mascotte/liquid.js';
import { lire, periodes, jour, heure, duree, instant, plus, lundi, total } from './logique.js';
const $ = id => document.getElementById(id);
const DEPOT = 'raul159951-collab/mes-heures-donnees', URL_ISSUES = `https://api.github.com/repos/${DEPOT}/issues`;
const lu = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
let cle = localStorage.getItem('heures-cle') || '', pointages = lu('heures-cache', []), mois = jour(Date.now()).slice(0, 7), edite = null, occupe = false;

async function api(url, options = {}, k = cle) {
  let r;
  try { r = await fetch(url, { cache: 'no-store', ...options, headers: { Authorization: `Bearer ${k}`, Accept: 'application/vnd.github+json' } }); }
  catch { throw Error('Pas de réseau'); }
  if (!r.ok) throw Error(r.status === 401 ? 'Clé refusée' : r.status === 404 ? 'Dépôt introuvable avec cette clé' : r.status === 403 ? 'Clé sans accès aux issues' : `Erreur GitHub ${r.status}`);
  return r.json();
}
const creer = (type, t) => api(URL_ISSUES, { method: 'POST', body: JSON.stringify({ title: type === 'a' ? 'arrivee' : 'depart', body: new Date(t).toISOString() }) });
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
    pointages = l.map(lire).filter(Boolean); garder(); $('message').textContent = '';
  } catch (e) { $('message').textContent = e.message; }
  occupe = false; afficher();
}

const el = (tag, props = {}, ...enfants) => { const e = Object.assign(document.createElement(tag), props); e.append(...enfants); return e; };
const nom = (j, o) => new Date(`${j}T12:00:00`).toLocaleDateString('fr-FR', o);
const lisible = d => d.replace(/^\S/, c => c.toUpperCase());
let semaine = lundi(jour(Date.now())), choisi = jour(Date.now()), dernierPointage = null;
const titreSemaine = l => { const f = plus(l, 6), memeMois = l.slice(0, 7) === f.slice(0, 7); return `${nom(l, memeMois ? { day: 'numeric' } : { day: 'numeric', month: 'long' })} au ${nom(f, { day: 'numeric', month: 'long' })}`; };
const hm = (e, ms) => { const [h, , m] = duree(ms).split(' '); e.replaceChildren(h, el('small', { textContent: 'h' }), m); };

function afficher() {
  const t = Date.now(), auj = jour(t), l = periodes(pointages, t), de = j => l.filter(p => p.jour === j), dernier = l.at(-1), actif = !!dernier?.encours;
  const somme = x => total(l.filter(p => lundi(p.jour) === x));
  document.body.classList.toggle('actif', actif);
  $('etat').textContent = actif ? 'Au travail' : lisible(nom(auj, { weekday: 'long', day: 'numeric', month: 'long' }));
  hm($('compteur'), actif && dernier.jour !== auj ? dernier.duree : total(de(auj)));
  $('sous').textContent = actif ? `depuis ${heure(dernier.a.t)}` : dernier?.d && jour(dernier.d.t) === auj ? `Parti à ${heure(dernier.d.t)}` : '';
  $('pointer').textContent = actif ? 'Partir' : 'Arriver';

  $('nomsemaine').textContent = semaine === lundi(auj) ? 'Cette semaine' : titreSemaine(semaine); $('sapres').disabled = semaine >= lundi(auj);
  $('jours').replaceChildren(...[...Array(7)].map((_, i) => plus(semaine, i)).map(j => {
    const ps = de(j), d = total(ps), manque = ps.some(p => p.manque);
    const b = el('button', { className: 'tuile' + (d || manque ? ' plein' : ''), disabled: j > auj, onclick: () => { choisi = j; afficher(); } }, el('b', { textContent: +j.slice(8) }), el('span', { textContent: lisible(nom(j, { weekday: 'short' }).replace('.', '')) }), el('em', { className: manque ? 'manque' : '', textContent: manque ? 'Oubli' : d ? duree(d).replace(' h ', ':') : '' }));
    b.setAttribute('aria-pressed', j === choisi); b.setAttribute('aria-label', `${nom(j, { weekday: 'long', day: 'numeric', month: 'long' })}, ${duree(d)}${manque ? ', oubli' : ''}`); return b;
  }));
  $('nomjour').textContent = choisi === auj ? 'Aujourd’hui' : lisible(nom(choisi, { weekday: 'long', day: 'numeric', month: 'long' }));
  const pl = de(choisi).map(p => el('span', { className: p.manque ? 'manque' : p.encours ? 'encours' : '', textContent: `${p.a ? heure(p.a.t) : 'Oubli'} – ${p.d ? heure(p.d.t) : p.encours ? 'en cours' : 'oubli'}` }));
  $('plages').replaceChildren(...(pl.length ? pl : [el('span', { className: 'rien', textContent: 'Aucune heure' })]));
  $('tsemaine').textContent = duree(somme(semaine));

  $('nommois').textContent = lisible(nom(mois + '-01', { month: 'long', year: 'numeric' })); $('apres').disabled = mois >= auj.slice(0, 7);
  hm($('tmois'), total(l.filter(p => p.jour.startsWith(mois))));
  const lundis = []; for (let x = lundi(mois + '-01'); x.slice(0, 7) <= mois && x <= auj; x = plus(x, 7)) lundis.unshift(x);
  $('semaines').replaceChildren(...lundis.map(x => el('button', { onclick: () => { allerSemaine(x); scrollTo({ top: 0, behavior: 'smooth' }); } }, el('span', { textContent: titreSemaine(x) }), l.some(p => p.manque && lundi(p.jour) === x) ? el('i', { textContent: 'Oubli' }) : '', el('b', { textContent: somme(x) ? duree(somme(x)) : '' }))));
}
const montrer = () => { const c = $('jours'), b = c.querySelector('[aria-pressed=true]'); if (b) c.scrollLeft = b.offsetLeft - c.offsetLeft - (c.clientWidth - b.offsetWidth) / 2; };
function allerSemaine(x) { const auj = jour(Date.now()); semaine = x; choisi = x === lundi(auj) ? auj : x; afficher(); montrer(); }
$('savant').onclick = () => allerSemaine(plus(semaine, -7)); $('sapres').onclick = () => allerSemaine(plus(semaine, 7)); $('corriger').onclick = () => ouvrir(choisi);

// La mascotte (module de Raul, non modifié) : elle réagit aux pointages et au doigt
const REACTIONS = ['hello', 'laugh', 'love', 'surprise', 'curious', 'shy', 'happy', 'thinking', 'impatient', 'sulk'];
const mascotte = new Liquid('#mascotte', { size: Math.min(innerWidth * .46, 200), shadow: false, colors: {} });
Object.assign(mascotte.canvas, { width: 1280, height: 720 }); mascotte.ctx.scale(2, 2); mascotte.ctx.imageSmoothingQuality = 'high';   // écran Retina
Object.assign(mascotte.off, { width: 640, height: 360 }); mascotte.im = mascotte.g.createImageData(640, 360);
mascotte.root.setAttribute('aria-label', 'Mascotte'); mascotte.play('loading'); mascotte.blend = 1;
let retour, tour = 0;
const repos = () => { const h = new Date().getHours(); return !document.body.classList.contains('actif') && (h >= 22 || h < 6) ? 'sleep' : 'idle'; };
const reagir = (nom, ms = 3200) => { clearTimeout(retour); mascotte.play(nom, { autoReturn: false }); if (ms) retour = setTimeout(() => mascotte.play(repos()), ms); };
mascotte.canvas.addEventListener('pointerup', () => { if (mascotte.animation === 'hello') reagir(REACTIONS[tour++ % REACTIONS.length]); else reagir('happy', 2600); });
new IntersectionObserver(([e]) => e.isIntersecting ? mascotte.resume() : mascotte.pause()).observe($('scene'));

function ligne(p) {
  const champ = (n, x) => { const i = el('input', { type: 'time', value: x ? heure(x.t) : '' }); i.setAttribute('aria-label', n); return i; };
  const r = el('div', { className: 'ligne' }), sup = el('button', { type: 'button', className: 'icone', onclick: () => { r.p ? (r.hidden = true) : r.remove(); } });
  sup.setAttribute('aria-label', 'Supprimer'); sup.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>';
  r.p = p; r.append(champ('Arrivée', p?.a), champ('Départ', p?.d), sup); return r;
}
function ouvrir(j) {
  edite = j; const l = periodes(pointages, Date.now()).filter(p => p.jour === j);
  $('titrejour').textContent = lisible(nom(j, { weekday: 'long', day: 'numeric', month: 'long' })); $('tjour').textContent = duree(total(l)); $('ejour').textContent = '';
  $('lignes').replaceChildren(...(l.length ? l : [null]).map(ligne)); $('djour').showModal();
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
  const b = e.target, type = document.body.classList.contains('actif') ? 'd' : 'a';
  b.disabled = true; $('message').textContent = ''; reagir('loading', 0);
  try {
    const i = await creer(type, Date.now()); noter(i); dernierPointage = i.number; allerSemaine(lundi(jour(Date.now())));
    const l = periodes(pointages, Date.now()), auj = jour(Date.now());
    $('titrefait').textContent = type === 'a' ? 'Arrivée enregistrée' : 'Départ enregistré'; $('heurefait').textContent = heure(lire(i).t);
    $('fjourn').textContent = duree(total(l.filter(p => p.jour === auj))); $('fsem').textContent = duree(total(l.filter(p => lundi(p.jour) === semaine)));
    $('annuler').textContent = 'Annuler ce pointage'; $('dfait').showModal(); reagir('success', 0); $('dfait').onclose = () => reagir(type === 'a' ? 'happy' : 'hello');
  } catch (x) { reagir('error'); $('message').textContent = `${x.message}, heure non enregistrée`; }
  b.disabled = false;
};
$('annuler').onclick = async e => {
  e.target.disabled = true;
  try { noter(await modifier(dernierPointage, { state: 'closed' })); $('dfait').close(); } catch (x) { e.target.textContent = x.message; }
  e.target.disabled = false; afficher();
};
$('sceau').setAttribute('d', [...Array(24)].map((_, i) => { const a = i * Math.PI / 12, r = i % 2 ? 41 : 48; return `${i ? 'L' : 'M'}${50 + r * Math.sin(a)} ${50 - r * Math.cos(a)}`; }).join('') + 'Z');
const changer = n => { const [a, m] = mois.split('-').map(Number); mois = jour(new Date(a, m - 1 + n, 1)).slice(0, 7); afficher(); };
$('avant').onclick = () => changer(-1); $('apres').onclick = () => changer(1);

const reglages = () => { $('fermereg').hidden = !cle; $('curl').disabled = $('cauth').disabled = !cle; if (!$('dreg').open) $('dreg').showModal(); };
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
$('app').hidden = false; afficher(); montrer();
await Promise.all([Promise.race([charger(), new Promise(f => setTimeout(f, 6000))]), new Promise(f => setTimeout(f, 1500))]);
document.body.classList.remove('charge'); reagir('happy', 2600); if (!cle) reglages();
setInterval(afficher, 15e3); document.addEventListener('visibilitychange', () => { if (!document.hidden) charger(); });
navigator.serviceWorker?.register('sw.js'); navigator.storage?.persist?.();
