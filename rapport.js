// Relevé d'heures du mois : une page A4 en PDF, écrite à la main (police Helvetica du lecteur, rien à charger)
import { jour, heure, plus, lundi, total, duree } from './logique.js';
const LARGEURS = { ':': [278, 333], ' ': [278, 278], h: [556, 611] };
const octets = s => s.replace(/’/g, '\x92').replace(/[^\x00-\xff]/g, '?').replace(/[\\()]/g, '\\$&');

const numero = l => { const j = new Date(`${plus(l, 3)}T12:00:00`); return 1 + Math.floor((j - new Date(j.getFullYear(), 0, 1)) / 6048e5); };   // semaine ISO, celle du jeudi

export function rapport(mois, personne, l, repos, logo) {
  const nom = (j, o) => new Date(`${j}T12:00:00`).toLocaleDateString('fr-FR', o), maj = t => t.replace(/^./, c => c.toUpperCase()), G = 48, D = 547, COL = [176, 246, 330, 400];
  const auj = jour(Date.now()), debut1 = l[0]?.jour ?? auj, jours = []; for (let j = mois + '-01'; j.startsWith(mois); j = plus(j, 1)) jours.push(j);
  const rangs = []; let semaine = [];
  for (const j of jours) {
    const ps = l.filter(p => p.jour === j), ouvre = new Date(`${j}T12:00:00`).getDay() % 6; semaine.push(...ps);
    const cases = ps.flatMap(p => [p.a ? heure(p.a.t) : 'oublié', p.d ? heure(p.d.t) : p.encours ? 'en cours' : 'oublié']), vide = !ps.length;
    if (vide) cases.push(repos.has(j) ? 'Repos' : 'Non renseigné');
    if (!vide || repos.has(j) || (ouvre && j >= debut1 && j < auj)) for (let i = 0; i < cases.length; i += 4) rangs.push({ jour: i ? '' : maj(nom(j, { weekday: 'long', day: 'numeric' })), cases: cases.slice(i, i + 4), h: !i && !vide ? duree(total(ps)) : '', vide });
    if (lundi(plus(j, 1)) !== lundi(j) || j === jours.at(-1)) { if (semaine.length) rangs.push({ jour: `Semaine ${numero(lundi(j))}`, cases: [], h: duree(total(semaine)), gras: true }); semaine = []; }
  }
  const o = [], ecrire = (x, y, t, taille = 10, gras = false, ton = .09) => o.push(`${ton} g BT /F${gras ? 2 : 1} ${taille} Tf ${x.toFixed(1)} ${y.toFixed(1)} Td (${octets(t)}) Tj ET`);
  const droite = (y, t, taille, gras, ton) => ecrire(D - 12 - [...t].reduce((n, c) => n + (LARGEURS[c]?.[+!!gras] ?? 556), 0) * taille / 1000, y, t, taille, gras, ton);
  const bloc = (x, y, w, h, ton, r = 6) => { const k = r * .45, p = (...n) => n.map(v => v.toFixed(1)).join(' '), X = x + w, Y = y + h; o.push(`${ton} g ${p(x + r, y)} m ${p(X - r, y)} l ${p(X - k, y, X, y + k, X, y + r)} c ${p(X, Y - r)} l ${p(X, Y - k, X - k, Y, X - r, Y)} c ${p(x + r, Y)} l ${p(x + k, Y, x, Y - k, x, Y - r)} c ${p(x, y + r)} l ${p(x, y + k, x + k, y, x + r, y)} c f`); };

  // le tracé du SVG n'a que des M, C, L et Z absolus : les mêmes ordres existent en PDF
  const trace = logo.replace(/([MCLZ])([^MCLZ]*)/g, (_, c, n) => `${n.trim()} ${{ M: 'm', C: 'c', L: 'l', Z: 'h' }[c]}\n`), e = 30 / 423;
  o.push(`q 0 g ${e} 0 0 ${-e} ${G - 312 * e} ${794 + 167 * e} cm\n${trace}f* Q`);
  ecrire(COL[3], 774, `Créé le ${nom(auj, { day: 'numeric', month: 'long', year: 'numeric' })}`, 9, false, .4);
  ecrire(G, 706, `Relevé d’heures`, 28, true); ecrire(G, 682, maj(nom(mois + '-01', { month: 'long', year: 'numeric' })), 14); if (personne) ecrire(COL[0], 682, personne, 14);

  bloc(G, 632, D - G, 26, .09); ['Jour', 'Arrivée', 'Départ', 'Arrivée', 'Départ'].forEach((t, i) => ecrire(i ? COL[i - 1] : G + 12, 641.5, t, 10, true, 1)); ecrire(D - 46, 641.5, 'Heures', 10, true, 1);
  const pas = Math.min(18, 452 / rangs.length);   // ponytail: tout tient sur une page en serrant les rangs, à paginer au-delà de ~40 rangs
  let y = 628;
  for (const r of rangs) { y -= pas; if (r.gras) bloc(G, y, D - G, pas - 1, .93, 5); const b = y + pas / 2 - 4; ecrire(G + 12, b, r.jour, 10, r.gras, r.vide ? .45 : .09); r.cases.forEach((c, i) => ecrire(COL[i], b, c, 10, false, r.vide ? .45 : .09)); if (r.h) droite(b, r.h, 10, r.gras); }
  const mien = l.filter(p => p.jour.startsWith(mois)), n = new Set(mien.filter(p => p.duree).map(p => p.jour)).size;
  y -= 40; bloc(G, y, D - G, 32, .09); ecrire(G + 12, y + 11.5, 'Total du mois', 13, true, 1); ecrire(COL[0], y + 11.5, `${n} jour${n > 1 ? 's' : ''} travaillé${n > 1 ? 's' : ''}`, 11, false, 1); droite(y + 11, duree(total(mien)), 15, true, 1);
  [[G, 'Signature de l’employé'], [G + 255, 'Signature de l’employeur']].forEach(([x, t]) => { bloc(x, 44, 244, 72, .95); ecrire(x + 12, 100, t, 9, false, .4); });

  const flux = o.join('\n'), police = n => `<< /Type /Font /Subtype /Type1 /BaseFont /${n} /Encoding /WinAnsiEncoding >>`;
  const objets = ['<< /Type /Catalog /Pages 2 0 R /Lang (fr) >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 6 0 R /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> >>', police('Helvetica'), police('Helvetica-Bold'), `<< /Length ${flux.length} >>\nstream\n${flux}\nendstream`, `<< /Title (Relev\xe9 d'heures ${mois}) >>`];
  let pdf = '%PDF-1.4\n'; const places = objets.map((x, i) => { const n = pdf.length; pdf += `${i + 1} 0 obj\n${x}\nendobj\n`; return n; }), debut = pdf.length;
  pdf += `xref\n0 ${objets.length + 1}\n0000000000 65535 f \n${places.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objets.length + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${debut}\n%%EOF`;
  return new Blob([Uint8Array.from(pdf, c => c.charCodeAt(0))], { type: 'application/pdf' });
}
