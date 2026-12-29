// Relevé d'heures du mois : une page A4 en PDF, écrite à la main (police Helvetica du lecteur, rien à charger)
import { heure, plus, lundi, total, duree } from './logique.js';
const LARGEURS = { ':': [278, 333], ' ': [278, 278], h: [556, 611] };
const octets = s => s.replace(/’/g, '\x92').replace(/[^\x00-\xff]/g, '?').replace(/[\\()]/g, '\\$&');

export function rapport(mois, personne, l, repos) {
  const nom = (j, o) => new Date(`${j}T12:00:00`).toLocaleDateString('fr-FR', o), G = 56, D = 539, COL = [190, 260, 340, 410];
  const jours = []; for (let j = mois + '-01'; j.startsWith(mois); j = plus(j, 1)) jours.push(j);
  const rangs = []; let semaine = [];
  for (const j of jours) {
    const ps = l.filter(p => p.jour === j); semaine.push(...ps);
    const cases = ps.flatMap(p => [p.a ? heure(p.a.t) : 'oublié', p.d ? heure(p.d.t) : p.encours ? 'en cours' : 'oublié']);
    if (!cases.length && repos.has(j)) cases.push('Repos');
    for (let i = 0; i === 0 || i < cases.length; i += 4) rangs.push({ jour: i ? '' : nom(j, { weekday: 'long', day: 'numeric' }), cases: cases.slice(i, i + 4), h: !i && ps.length ? duree(total(ps)) : '' });
    if (lundi(plus(j, 1)) !== lundi(j) || j === jours.at(-1)) { if (semaine.length) rangs.push({ jour: 'Total de la semaine', cases: [], h: duree(total(semaine)), gras: true }); semaine = []; }
  }
  const o = [], ecrire = (x, y, t, taille = 10, gras = false) => o.push(`BT /F${gras ? 2 : 1} ${taille} Tf ${x.toFixed(1)} ${y.toFixed(1)} Td (${octets(t)}) Tj ET`);
  const droite = (y, t, taille, gras) => ecrire(D - [...t].reduce((n, c) => n + (LARGEURS[c]?.[+!!gras] ?? 556), 0) * taille / 1000, y, t, taille, gras);
  const bande = (y, h) => o.push(`0.93 g ${G - 8} ${y.toFixed(1)} ${D - G + 16} ${h.toFixed(1)} re f 0 g`);
  ecrire(G, 776, 'Relevé d’heures', 20, true); ecrire(G, 754, nom(mois + '-01', { month: 'long', year: 'numeric' }).replace(/^./, c => c.toUpperCase()), 12); if (personne) ecrire(G, 738, personne, 12);
  ['Jour', 'Arrivée', 'Départ', 'Arrivée', 'Départ'].forEach((t, i) => ecrire(i ? COL[i - 1] : G, 706, t, 10, true)); ecrire(D - 32.2, 706, 'Heures', 9.7, true);
  const pas = Math.min(16.5, 620 / rangs.length);   // ponytail: tout tient sur une page en serrant les rangs, à paginer au-delà de ~60 rangs
  let y = 706;
  for (const r of rangs) { y -= pas; if (r.gras) bande(y - pas * .3, pas); ecrire(G, y, r.jour, 10, r.gras); r.cases.forEach((c, i) => ecrire(COL[i], y, c)); if (r.h) droite(y, r.h, 10, r.gras); }
  ecrire(G, y - 34, 'Total du mois', 14, true); droite(y - 34, duree(total(l.filter(p => p.jour.startsWith(mois)))), 14, true);

  const flux = o.join('\n'), police = n => `<< /Type /Font /Subtype /Type1 /BaseFont /${n} /Encoding /WinAnsiEncoding >>`;
  const objets = ['<< /Type /Catalog /Pages 2 0 R /Lang (fr) >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 6 0 R /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> >>', police('Helvetica'), police('Helvetica-Bold'), `<< /Length ${flux.length} >>\nstream\n${flux}\nendstream`, `<< /Title (Relev\xe9 d'heures ${mois}) >>`];
  let pdf = '%PDF-1.4\n'; const places = objets.map((x, i) => { const n = pdf.length; pdf += `${i + 1} 0 obj\n${x}\nendobj\n`; return n; }), debut = pdf.length;
  pdf += `xref\n0 ${objets.length + 1}\n0000000000 65535 f \n${places.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objets.length + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${debut}\n%%EOF`;
  return new Blob([Uint8Array.from(pdf, c => c.charCodeAt(0))], { type: 'application/pdf' });
}
