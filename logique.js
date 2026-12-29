// Pointages -> périodes de travail. Un pointage = {id, type:'a'|'d'|'r', t:ms} ; r = jour de repos confirmé
export const TROU = 5 * 6e4;     // sortie puis retour en moins de 5 min : le GPS a sauté, on continue
export const MAX = 16 * 36e5;    // plus de 16 h ouvertes : le départ manque

export function lire(issue) {
  const type = { a: 'a', d: 'd', r: 'r' }[(issue.title || '').trim()[0]?.toLowerCase()];
  const corrige = Date.parse((issue.body || '').trim());
  const t = Number.isNaN(corrige) ? Date.parse(issue.created_at) : corrige;
  return type && !issue.pull_request && !Number.isNaN(t) ? { id: issue.number, type, t } : null;
}

export function periodes(pointages, maintenant) {
  const l = [];
  for (const p of pointages.filter(p => p.type !== 'r').sort((x, y) => x.t - y.t || x.id - y.id)) {
    const s = l.at(-1), ouverte = s && s.a && !s.d && p.t - s.a.t < MAX;
    if (p.type === 'a') {
      if (ouverte) s.ids.push(p.id);
      else if (s?.a && s.d && p.t - s.d.t < TROU) { s.d = null; s.ids.push(p.id); }
      else l.push({ a: p, d: null, ids: [p.id] });
    } else if (ouverte) { s.d = p; s.ids.push(p.id); }
    else if (s?.d && p.t - s.d.t < TROU) s.ids.push(p.id);
    else l.push({ a: null, d: p, ids: [p.id] });
  }
  return l.map((s, i) => {
    const encours = !!s.a && !s.d && i === l.length - 1 && maintenant - s.a.t < MAX;
    const fin = s.d?.t ?? (encours ? maintenant : null);
    return { ...s, encours, manque: !s.a || fin === null, duree: !s.a || fin === null ? 0 : s.d ? minute(fin) - minute(s.a.t) : Math.max(0, fin - s.a.t), jour: jour((s.a ?? s.d).t) };
  });
}

const minute = t => Math.floor(t / 6e4) * 6e4;   // une période finie compte les minutes affichées, le rapport tombe juste
const z = n => String(n).padStart(2, '0');
export const jour = t => { const d = new Date(t); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
export const heure = t => { const d = new Date(t); return `${z(d.getHours())}:${z(d.getMinutes())}`; };
export const duree = ms => { const m = Math.floor(ms / 6e4); return `${Math.floor(m / 60)} h ${z(m % 60)}`; };
export const instant = (j, h) => new Date(`${j}T${h}:00`).getTime();
export const plus = (j, n) => { const d = new Date(`${j}T12:00:00`); d.setDate(d.getDate() + n); return jour(d); };
export const lundi = j => plus(j, -((new Date(`${j}T12:00:00`).getDay() + 6) % 7));
export const repos = pointages => new Set(pointages.filter(p => p.type === 'r').map(p => jour(p.t)));
export function questions(pointages, maintenant) {   // jours à éclaircir, du plus récent au plus ancien, depuis le mois dernier
  const l = periodes(pointages, maintenant), libres = repos(pointages), auj = jour(maintenant), q = [];
  if (!l.length) return q;
  const avant = plus(auj.slice(0, 8) + '01', -1).slice(0, 8) + '01';
  for (let j = l[0].jour > avant ? l[0].jour : avant; j < auj; j = plus(j, 1)) {
    const ps = l.filter(p => p.jour === j), m = ps.find(p => p.manque), s = new Date(`${j}T12:00:00`).getDay();
    if (m) q.unshift({ j, type: m.a ? 'depart' : 'arrivee' });
    else if (!ps.length && !libres.has(j) && s % 6) q.unshift({ j, type: 'jour' });
  }
  return q;
}
export const total = l => l.reduce((s, p) => s + p.duree, 0);
export function distance(a, b) {   // mètres entre deux [lat, lng]
  const r = Math.PI / 180, s = (x, y) => Math.sin((y - x) * r / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(s(a[0], b[0]) + Math.cos(a[0] * r) * Math.cos(b[0] * r) * s(a[1], b[1])));
}
