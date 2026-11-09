// Étape C: Montfavet (map v3) and the appel d'offres against the Générale des Flots.
import { it, expect, beforeEach, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { SITES, MAP, QUARTERS, quarterOf, qTravel, DEPOT, GROUPS_BY_Q } from '../src/map';
import * as G from '../src/game';
import { JOBS } from '../src/content';
import { judge, afterBilan, arcOf, settle, agenceDefaults, credible, margeLeft, AO_NEWS, RIVAL, ROUNDS, AO_TIE_STARS, type Rival } from '../src/tender';
import { search } from './search';
import { playKind } from './bot';

const mem: Record<string, string> = {};
beforeEach(() => { for (const k of Object.keys(mem)) delete mem[k]; vi.stubGlobal('localStorage', { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; }, removeItem: (k: string) => { delete mem[k]; } }); });

it('map v3 keeps every v2 site and node exactly (saves stay valid), and adds Montfavet after them', () => {
  const S2 = SITES.slice(0, MAP.mz).map((s) => `${s.street}|${s.num}|${s.x},${s.y}`).join('\n');
  expect(MAP.mz).toBe(3142); expect(createHash('sha1').update(S2).digest('hex')).toBe('7226f178670fc61559fc1a5d5cd434b521b4a1ac');
  expect(createHash('sha1').update(MAP.graph.nodes.slice(0, 16355 * 2).join(',')).digest('hex')).toBe('71e6dba26fc86b65c069a1915bba43026a0ba944');
  expect(MAP.v).toBe(3); expect(QUARTERS.at(-1)!.t).toBe('Montfavet'); expect(G.MQ).toBe(QUARTERS.length - 1);
  const m = SITES.slice(MAP.mz!); expect(m.length).toBeGreaterThan(250);
  for (let i = MAP.mz!; i < SITES.length; i++) expect(quarterOf(i), `${SITES[i].num} ${SITES[i].street}`).toBe(G.MQ);
  for (let i = 0; i < MAP.mz!; i++) expect(quarterOf(i)).not.toBe(G.MQ);
  expect(GROUPS_BY_Q[G.MQ].length).toBeGreaterThan(80);
  // real OSM addresses of the extract, around the Marché de Montfavet
  const mtf = JSON.parse(readFileSync('data/osm-montfavet.json', 'utf8')) as { elements: { tags?: Record<string, string> }[] };
  const real = new Set(mtf.elements.filter((e) => e.tags?.['addr:housenumber']).map((e) => `${e.tags!['addr:housenumber'].trim()} ${e.tags!['addr:street'].trim()}`));
  for (const s of m) expect(real.has(`${s.num} ${s.street}`), `${s.num} ${s.street}`).toBe(true);
});
it('travel: Montfavet is far from everything (2 h), 1 h from the depot even at the start of the day, 0 h inside', () => {
  for (let q = 0; q < G.MQ; q++) { expect(qTravel(q, G.MQ)).toBe(2); expect(qTravel(G.MQ, q)).toBe(2); }
  const g = G.newGame(3); G.startDay(g); const a = MAP.mz!, b = MAP.mz! + 40, intra = 0;
  expect(G.travelCost(g, DEPOT, a)).toBe(G.DEPOT_MTF); expect(G.DEPOT_MTF).toBe(1);
  expect(G.travelCost(g, SITES[a].node, b)).toBe(0); expect(G.travelCost(g, SITES[a].node, intra)).toBe(2); expect(G.travelCost(g, SITES[intra].node, a)).toBe(2);
  expect(G.travelWhy(g, DEPOT, a)).toMatch(/Montfavet/);
});
it('no Montfavet ticket before the tender is won; once won, 2 then 3 plain tickets a day over there (never urgent, never on RDV)', () => {
  for (const s of [100, 113, 126]) { const g = playKind(s, 'opt', undefined, true); expect(Object.values(g.tickets).some((t) => quarterOf(t.site) === G.MQ)).toBe(false); }
  for (const s of [100, 113, 126]) {
    const g = G.newGame(s); g.mtf = true; g.gen = true; G.startDay(g); const per: number[] = [];
    playKind(s, 'opt', (h, at) => { if (at !== 'plan' || h.today!.slot !== 0 || per.length > h.day) return; per.push(Object.values(h.tickets).filter((t) => t.day === h.day && t.slot === 0 && quarterOf(t.site) === G.MQ).length);
      for (const t of Object.values(h.tickets)) if (quarterOf(t.site) === G.MQ) { expect(t.rdv).toBeNull(); expect(JOBS[t.job].urgent).toBeFalsy(); } }, true, g);
    expect(per[0]).toBe(0); for (let d = 1; d < per.length; d++) expect(per[d], `seed ${s} day ${d + 1}`).toBe(G.MTF_PER_DAY(d));
  }
});
it('the daily never goes to Montfavet', async () => {
  const D = await import('../src/daily'); for (const k of ['2026-12-01', '2026-07-14', '2027-03-03']) { const { g } = D.dailyGame(k); expect(g.mtf).toBeUndefined(); expect(Object.values(g.tickets).some((t) => quarterOf(t.site) === G.MQ)).toBe(false); }
});
it('3★ every day with Montfavet (30 seeds, summer and winter), and the obvious plan stays below', () => {
  const seeds = Array.from({ length: 30 }, (_, i) => 100 + 13 * i);
  for (const season of [undefined, 'hiver'] as const) for (const s of seeds) { const f = search(s, { mtf: true, season }); expect(f.ok, `${season ?? 'ete'} seed ${s}: ${f.stars.join('')}`).toBe(true); }
  const O = seeds.map((s) => playKind(s, 'obvious', undefined, false, undefined, undefined, true)), X = seeds.map((s) => playKind(s, 'random', undefined, false, undefined, undefined, true));
  const avg = (A: typeof O, d: number) => A.reduce((a, g) => a + g.history[d].stars, 0) / seeds.length;
  console.log('montfavet balance per day obvious', Array.from({ length: 10 }, (_, d) => avg(O, d).toFixed(2)).join(' '), 'random', Array.from({ length: 10 }, (_, d) => avg(X, d).toFixed(2)).join(' '));
  for (let d = 1; d < 10; d++) expect(avg(X, d), `day ${d + 1}`).toBeLessThan(avg(O, d) - 0.15);
  const tot = (A: typeof O) => A.reduce((a, g) => a + G.totalStars(g), 0) / seeds.length; console.log('montfavet totals obvious', tot(O), 'random', tot(X)); expect(tot(O)).toBeLessThanOrEqual(30 - 6);
}, 600000);

it('tender: the commission judges three rounds, best of three, with a credible yield and a tie-break on stars', () => {
  const P = (prix: string, invest: string, rdt: string) => ({ prix, invest, rdt });
  // the marge (3) is spent on the three rounds: a strong yield engagement costs marge too
  expect(margeLeft(P('confort', 'secto', 'r84'))).toBe(0); expect(margeLeft(P('serre', 'secto', 'r82'))).toBe(-1);
  // against the price-cutter (3,1,2): skip the price war, win investments and the yield
  expect(judge(P('confort', 'secto', 'r84'), 'prix', 0.845, 10).win).toBe(true);
  const notCred = judge(P('confort', 'secto', 'r84'), 'prix', 0.83, 10); expect(notCred.rounds[2].me).toBe(0); expect(notCred.win).toBe(false); expect(notCred.rounds[2].note).toMatch(/crédible/);
  // a tie (1 round each) goes to the player only with a good last fortnight
  const tie = judge(P('juste', 'secto', 'r82'), 'prix', 0.83, AO_TIE_STARS); expect(tie.tie).toBe(true); expect(tie.win).toBe(true);
  expect(judge(P('juste', 'secto', 'r82'), 'prix', 0.83, AO_TIE_STARS - 1).win).toBe(false);
  // every rival can be beaten by reading the rumour right, with a yield the bots reach (84 %)
  for (const r of Object.keys(RIVAL) as Rival[]) { let best = 0; for (const a of ROUNDS[0].options) for (const b of ROUNDS[1].options) for (const c of ROUNDS[2].options) { const p = P(a.id, b.id, c.id); if (margeLeft(p) < 0) continue; const v = judge(p, r, 0.84, 0); if (v.win) best = Math.max(best, v.me); } expect(best, r).toBeGreaterThanOrEqual(2); }
  // and no single pick wins against all three styles (the rumour matters)
  let allWin = 0; for (const a of ROUNDS[0].options) for (const b of ROUNDS[1].options) for (const c of ROUNDS[2].options) { const p = P(a.id, b.id, c.id); if (margeLeft(p) < 0) continue; if ((Object.keys(RIVAL) as Rival[]).every((r) => judge(p, r, 0.84, 0).win)) allWin++; }
  expect(allWin).toBe(0);
  expect(credible('r80', 0.8)).toBe(true); expect(credible('r82', 0.8149)).toBe(false);
});
it('tender arc: opens after the 2nd fortnight, reopens 2 fortnights after a loss, and feeds the briefing news', () => {
  const a = agenceDefaults(); const r = () => 0.5;
  expect(arcOf(a, 0)).toBeUndefined(); expect(arcOf(a, 1)).toBe('annonce');
  expect(afterBilan(a, 1, 20, r, 0.843)).toBe(false); expect(afterBilan(a, 2, 22, r, 0.81)).toBe(true); expect(a.bestY).toBe(0.843); expect(a.ao).toBe('ouvert'); expect(a.last).toBe(22); expect(a.rival).toBeDefined(); expect(arcOf(a, 2)).toBe('ouvert');
  settle(a, { win: false } as never, 2); expect(a.ao).toBe('perdu'); expect(arcOf(a, 2)).toBe('perdu');
  expect(afterBilan(a, 3, 20, r)).toBe(false); expect(afterBilan(a, 4, 20, r)).toBe(true);
  settle(a, { win: true } as never, 4); expect(a.ao).toBe('gagne'); expect(arcOf(a, 4)).toBe('gagne'); expect(arcOf(a, 5)).toBeUndefined(); expect(afterBilan(a, 5, 20, r)).toBe(false);
  // news on the briefing of the matching days
  const g = G.newGame(4); g.ao = 'annonce'; G.startDay(g); expect(g.news.join()).not.toMatch(/Montfavet/); playKind(4, 'opt', undefined, false, g); G.nextDay(g); G.startDay(g); expect(g.news[0]).toBe(AO_NEWS.annonce[1]);
  for (const t of Object.values(AO_NEWS)) for (const line of Object.values(t)) { expect(line).not.toMatch(/Suez|Veolia/i); }
});
it('saves: the agency survives a new fortnight, older saves get a fresh agency, broken fields are dropped', async () => {
  const S = await import('../src/storage');
  const s = S.defaults(); s.agence = { ao: 'gagne', at: 3, last: 25, tries: 1, bestY: 0.842 }; const g = G.newGame(5); g.mtf = true; g.ao = 'gagne'; G.startDay(g); s.game = g; S.save(s);
  const back = S.load(); expect(back.agence).toEqual({ ao: 'gagne', at: 3, last: 25, tries: 1, bestY: 0.842 }); expect(back.game!.mtf).toBe(true); expect(back.game!.ao).toBe('gagne');
  expect(S.sanitize({ ...s, agence: undefined }).agence).toEqual(agenceDefaults());
  expect(S.sanitize({ ...s, agence: { ao: 'ouvert', at: 2 } }).agence!.rival).toBe('equi');
  expect(S.sanitize({ ...s, agence: { ao: 'n/importe', at: -1, rival: 'x' } }).agence).toEqual(agenceDefaults());
  const bad = JSON.parse(JSON.stringify(g)); bad.mtf = 'oui'; bad.ao = 'x'; const b2 = S.sanitize({ ...s, game: bad }).game!; expect(b2.mtf).toBeUndefined(); expect(b2.ao).toBeUndefined();
});
it('a mid-day save from map v2 loads as v3 with its capys exactly where they were', async () => {
  const S = await import('../src/storage'); const { MAP_V } = await import('../src/map');
  const g = G.newGame(8); G.startDay(g); const old = JSON.parse(JSON.stringify(g)); old.map = 2; const ids = Object.keys(old.today.capys); old.today.capys[ids[0]].pos = 1234; old.today.capys[ids[1]].pos = 9876;
  const s = S.defaults(); s.game = old; mem[S.KEY] = JSON.stringify(s);
  const back = S.load().game!; expect(back.map).toBe(MAP_V); expect(back.today!.capys[ids[0] as 'josette'].pos).toBe(1234); expect(back.today!.capys[ids[1] as 'josette'].pos).toBe(9876);
});
