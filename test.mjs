import assert from 'node:assert/strict';
import { lire, periodes, duree, instant, lundi, plus, total, distance, questions } from './logique.js';
const J = '2026-12-29', H = (h, j = J) => instant(j, h); let id = 0;
const a = (h, j) => ({ id: ++id, type: 'a', t: H(h, j) }), d = (h, j) => ({ id: ++id, type: 'd', t: H(h, j) });
const f = (l, m = H('23:00')) => periodes(l, m);
assert.equal(duree(total(f([a('08:00'), d('12:00'), a('12:45'), d('17:00')]))), '8 h 15');
let r = f([a('08:00'), d('10:00'), a('10:03'), d('16:00')]); assert.equal(r.length, 1); assert.equal(duree(total(r)), '8 h 00');   // saut GPS
r = f([a('08:00'), a('08:02'), d('16:00'), d('16:01')]); assert.equal(r.length, 1); assert.equal(duree(total(r)), '8 h 00');       // doublons
r = f([a('08:00')], H('09:30')); assert.ok(r[0].encours); assert.equal(duree(total(r)), '1 h 30');
r = f([a('08:00', '2026-12-28'), a('08:00'), d('09:00')]); assert.ok(r[0].manque); assert.equal(total(r), 36e5);                   // départ oublié
r = f([d('17:00')]); assert.ok(r[0].manque); assert.equal(total(r), 0);                                                         // arrivée oubliée
r = f([a('22:00', '2026-12-28'), d('06:00')]); assert.equal(r[0].jour, '2026-12-28'); assert.equal(duree(total(r)), '8 h 00');    // nuit
r = f([d('16:00'), a('08:00')]); assert.equal(duree(total(r)), '8 h 00');                                                       // désordre
assert.equal(lundi('2027-01-03'), '2026-12-28'); assert.equal(plus('2026-12-31', 1), '2027-01-01');
assert.equal(lire({ number: 1, title: 'Arrivee', body: null, created_at: '2026-12-29T07:00:00Z' }).t, Date.UTC(2026, 11, 29, 7));
assert.equal(lire({ number: 1, title: 'depart', body: '2026-12-29T08:00:00.000Z', created_at: '2026-12-29T07:00:00Z' }).t, Date.UTC(2026, 11, 29, 8));
assert.equal(lire({ number: 1, title: 'bug', created_at: '2026-12-29T07:00:00Z' }), null);
assert.ok(Math.abs(distance([50.8467, 4.3525], [50.8949, 4.3415]) - 5415) < 30); assert.equal(distance([50, 4], [50, 4]), 0);
{ const P = (id, type, s) => ({ id, type, t: new Date(s).getTime() });   // lundi 21/12 travaillé, mardi oublié, mercredi repos, jeudi et vendredi à demander, week-end ignoré
  const p = [P(1, 'a', '2026-12-21T08:00:50'), P(2, 'd', '2026-12-21T12:00:10'), P(3, 'a', '2026-12-22T08:00:00'), P(4, 'r', '2026-12-23T12:00:00')], t = new Date('2026-12-28T09:00:00').getTime();
  assert.deepEqual(questions(p, t), [{ j: '2026-12-25', type: 'jour' }, { j: '2026-12-24', type: 'jour' }, { j: '2026-12-22', type: 'depart' }]);
  assert.equal(periodes(p, t)[0].duree, 4 * 36e5); assert.deepEqual(questions([], t), []); }
console.log('ok');
