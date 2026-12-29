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
const horaire = p => `${p.a ? heure(p.a.t) : '?'} – ${p.d ? heure(p.d.t) : p.encours ? '' : '?'}`;

function afficher() {
  const t = Date.now(), auj = jour(t), l = periodes(pointages, t), de = j => l.filter(p => p.jour === j), dernier = l.at(-1);
  const actif = !!dernier?.encours;
  document.body.classList.toggle('actif', actif);
  $('etat').textContent = actif ? `Au travail depuis ${heure(dernier.a.t)}` : dernier?.d && jour(dernier.d.t) === auj ? `Parti à ${heure(dernier.d.t)}` : nom(auj, { weekday: 'long', day: 'numeric', month: 'long' });
  const [h, , m] = duree(actif && dernier.jour !== auj ? dernier.duree : total(de(auj))).split(' ');
  $('compteur').replaceChildren(h, el('small', { textContent: 'h' }), m);
  $('pointer').textContent = actif ? 'Partir' : 'Arriver';

  const lun = lundi(auj), sem = [...Array(7)].map((_, i) => plus(lun, i)), ls = l.filter(p => sem.includes(p.jour));
  $('tsemaine').textContent = duree(total(ls));
  const pos = (x, j) => (x - instant(j, '00:00')) / 36e5;
  let min = 6, max = 20;
  for (const p of ls) { const a = pos((p.a ?? p.d).t, p.jour), b = p.d ? pos(p.d.t, p.jour) : p.encours ? pos(t, p.jour) : a; min = Math.min(min, Math.floor(a)); max = Math.max(max, Math.min(24, Math.ceil(b))); }
  const y = x => Math.min(100, (x - min) / (max - min) * 100);
  const reperes = el('div', { className: 'heures' }); reperes.setAttribute('aria-hidden', 'true');
  for (let x = Math.ceil(min / 4) * 4; x <= max; x += 4) { const s = el('span', { textContent: x }); s.style.top = y(x) + '%'; reperes.append(s); }
  $('semaine').replaceChildren(reperes, ...sem.map(j => {
    const piste = el('span', { className: 'piste' });
    for (const p of de(j)) { const a = y(pos((p.a ?? p.d).t, j)), b = p.manque ? a : y(pos(p.d?.t ?? t, j)), i = el('i', { className: p.manque ? 'manque' : '' }); i.style.top = Math.min(a, 98) + '%'; i.style.height = b - a + '%'; piste.append(i); }
    const d = total(de(j)), c = el('button', { className: 'col' + (j === auj ? ' auj' : ''), disabled: j > auj, onclick: () => ouvrir(j) }, nom(j, { weekday: 'narrow' }), piste, el('b', { textContent: d ? duree(d).replace(' h ', ':') : '' }));
    c.setAttribute('aria-label', `${nom(j, { weekday: 'long', day: 'numeric' })}, ${duree(d)}`); return c;
  }));

  const lm = l.filter(p => p.jour.startsWith(mois));
  $('nommois').textContent = nom(mois + '-01', { month: 'long', year: 'numeric' }); $('tmois').textContent = duree(total(lm)); $('apres').disabled = mois >= auj.slice(0, 7);
  $('jours').replaceChildren(...[...new Set(lm.map(p => p.jour))].reverse().map(j => el('li', {}, el('button', { onclick: () => ouvrir(j) },
    el('b', { textContent: nom(j, { weekday: 'short', day: 'numeric' }) }), el('span', { className: de(j).some(p => p.manque) ? 'manque' : '', textContent: de(j).map(horaire).join('\n') }), el('b', { textContent: duree(total(de(j))) })))));
}

function ligne(p) {
  const champ = (n, x) => { const i = el('input', { type: 'time', value: x ? heure(x.t) : '' }); i.setAttribute('aria-label', n); return i; };
  const r = el('div', { className: 'ligne' }), sup = el('button', { type: 'button', className: 'icone', onclick: () => { r.p ? (r.hidden = true) : r.remove(); } });
  sup.setAttribute('aria-label', 'Supprimer'); sup.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>';
  r.p = p; r.append(champ('Arrivée', p?.a), champ('Départ', p?.d), sup); return r;
}
function ouvrir(j) {
  edite = j; const l = periodes(pointages, Date.now()).filter(p => p.jour === j);
  $('titrejour').textContent = nom(j, { weekday: 'long', day: 'numeric', month: 'long' }); $('tjour').textContent = duree(total(l)); $('ejour').textContent = '';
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
  e.target.disabled = true;
  try { noter(await creer(document.body.classList.contains('actif') ? 'd' : 'a', Date.now())); $('message').textContent = ''; } catch (x) { $('message').textContent = x.message; }
  e.target.disabled = false; afficher();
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
setInterval(afficher, 15e3); document.addEventListener('visibilitychange', () => { if (!document.hidden) charger(); });
navigator.serviceWorker?.register('sw.js'); navigator.storage?.persist?.();
