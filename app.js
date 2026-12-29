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
let semaine = lundi(jour(Date.now())), frais = new Set();

// Compteur à rouleaux : chaque tambour glisse jusqu'à son chiffre
function rouleaux(ms) {
  const c = $('compteur'), m = Math.floor(ms / 6e4), h = String(Math.floor(m / 60)), mn = String(m % 60).padStart(2, '0');
  if (c.dataset.n !== String(h.length)) {
    c.dataset.n = h.length;
    const t = () => el('i', {}, el('span', {}, ...[...'0123456789'].map(n => el('b', { textContent: n }))));
    c.replaceChildren(...[...h].map(t), el('em', { textContent: 'h' }), t(), t(), el('em', { textContent: 'min' }));
    [...c.children].forEach(x => x.setAttribute('aria-hidden', 'true')); c.setAttribute('role', 'img'); void c.offsetHeight;
  }
  c.setAttribute('aria-label', `${h} h ${mn} aujourd’hui`);
  c.querySelectorAll('span').forEach((s, i) => s.style.setProperty('--n', (h + mn)[i]));
}
const tampon = (p, manque) => {
  if (!p) return el('span', { className: manque ? 'manque' : 'vide', textContent: manque ? 'oubli' : '' });
  const s = el('span', { className: 'tampon' + (frais.has(p.id) ? ' frais' : ''), textContent: heure(p.t) });
  s.style.setProperty('--r', `${(p.id * 37 % 7 - 3) * .7}deg`); s.style.setProperty('--y', `${p.id * 53 % 5 - 2}px`); s.style.setProperty('--o', .82 + p.id * 29 % 5 * .045);
  return el('span', {}, s);
};
const titreSemaine = l => { const f = plus(l, 6), memeMois = l.slice(0, 7) === f.slice(0, 7); return `${nom(l, memeMois ? { day: 'numeric' } : { day: 'numeric', month: 'long' })} au ${nom(f, { day: 'numeric', month: 'long' })}`; };

function afficher() {
  const t = Date.now(), auj = jour(t), l = periodes(pointages, t), de = j => l.filter(p => p.jour === j), dernier = l.at(-1), actif = !!dernier?.encours;
  document.body.classList.toggle('actif', actif);
  $('etat').textContent = actif ? `Au travail depuis ${heure(dernier.a.t)}` : dernier?.d && jour(dernier.d.t) === auj ? `Parti à ${heure(dernier.d.t)}` : lisible(nom(auj, { weekday: 'long', day: 'numeric', month: 'long' }));
  rouleaux(actif && dernier.jour !== auj ? dernier.duree : total(de(auj)));
  $('pointer').textContent = actif ? 'Partir' : 'Arriver';

  const jours = [...Array(7)].map((_, i) => plus(semaine, i)), somme = x => total(l.filter(p => lundi(p.jour) === x));
  $('carte').replaceChildren(
    el('h2', { textContent: `Semaine du ${titreSemaine(semaine)}` }),
    el('div', { className: 'entete' }, ...['', 'arrivée', 'départ', 'arrivée', 'départ', 'total'].map(x => el('span', { textContent: x }))),
    ...jours.map(j => {
      const ps = de(j), d = total(ps), cases = [];
      for (let i = 0; i < Math.max(2, ps.length + ps.length % 2); i++) cases.push(tampon(ps[i]?.a, ps[i]?.manque), tampon(ps[i]?.d, ps[i]?.manque));
      const b = el('button', { className: 'jour' + (j === auj ? ' auj' : ''), disabled: j > auj, onclick: () => ouvrir(j) }, el('span', { className: 'nom', textContent: lisible(nom(j, { weekday: 'short' }).replace('.', '')) + ' ' + +j.slice(8) }), el('span', { className: 'cases' }, ...cases), el('b', { textContent: d ? duree(d).replace(' h ', ':') : '' }));
      b.setAttribute('aria-label', `${nom(j, { weekday: 'long', day: 'numeric', month: 'long' })}, ${ps.map(p => `${p.a ? heure(p.a.t) : 'arrivée oubliée'} à ${p.d ? heure(p.d.t) : p.encours ? 'maintenant' : 'départ oublié'}`).join(', ') || 'rien'}, ${duree(d)}`); return b;
    }),
    el('div', { className: 'somme' }, el('span', { textContent: 'Total' }), el('b', { textContent: duree(somme(semaine)) })));

  $('nommois').textContent = lisible(nom(mois + '-01', { month: 'long', year: 'numeric' })); $('apres').disabled = mois >= auj.slice(0, 7);
  $('tmois').textContent = duree(total(l.filter(p => p.jour.startsWith(mois))));
  const lundis = []; for (let x = lundi(mois + '-01'); x.slice(0, 7) <= mois && x <= auj; x = plus(x, 7)) lundis.unshift(x);
  $('cartes').replaceChildren(...lundis.filter(x => x !== semaine).map(x => el('button', { className: 'rangee', onclick: () => sortir(x) }, el('span', { textContent: titreSemaine(x) }), l.some(p => p.manque && lundi(p.jour) === x) ? el('span', { className: 'manque', textContent: 'oubli' }) : '', el('b', { textContent: somme(x) ? duree(somme(x)) : '' }))));
}

const calme = matchMedia('(prefers-reduced-motion:reduce)');
const bouger = async (e, de, a, ms, courbe) => { if (!calme.matches) await e.animate([{ transform: de }, { transform: a }], { duration: ms, easing: courbe, fill: 'forwards' }).finished.catch(() => {}); };
const RENTREE = 'translateY(-101%)', poser = e => e.getAnimations().forEach(x => x.cancel());
async function sortir(x) {   // range la carte et sort celle de la semaine choisie
  const c = $('carte'); scrollTo({ top: 0, behavior: calme.matches ? 'auto' : 'smooth' });
  await bouger(c, 'none', RENTREE, 240, 'cubic-bezier(.6,0,.9,.4)'); semaine = x; afficher();
  await bouger(c, RENTREE, 'none', 420, 'cubic-bezier(.2,.9,.3,1)'); poser(c);
}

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
$('pointer').onclick = async e => {   // la carte monte dans la machine, ressort tamponnée
  const b = e.target, c = $('carte'), type = document.body.classList.contains('actif') ? 'd' : 'a';
  if (b.disabled) return;
  b.disabled = true; document.body.classList.add('frappe'); semaine = lundi(jour(Date.now())); $('message').textContent = '';
  const monte = bouger(c, 'none', 'translateY(-34%)', 200, 'cubic-bezier(.5,0,.8,.5)');
  try { const i = await creer(type, Date.now()); await monte; noter(i); frais = new Set([i.number]); if (!calme.matches) $('machine').animate([{ translate: '0 0' }, { translate: '0 3px' }, { translate: '0 0' }], { duration: 130 }); }
  catch (x) { await monte; $('message').textContent = `${x.message}, heure non enregistrée`; }
  document.body.classList.remove('frappe'); afficher();
  await bouger(c, 'translateY(-34%)', 'none', 380, 'cubic-bezier(.2,.9,.3,1)'); poser(c); frais.clear(); b.disabled = false;
};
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

$('app').hidden = false; afficher(); cle ? charger() : reglages();
bouger($('carte'), RENTREE, 'none', 700, 'cubic-bezier(.2,.9,.3,1)').then(() => poser($('carte')));
setInterval(afficher, 15e3); document.addEventListener('visibilitychange', () => { if (!document.hidden) charger(); });
navigator.serviceWorker?.register('sw.js'); navigator.storage?.persist?.();
