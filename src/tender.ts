// L'appel d'offres de Montfavet (étape C): the agency's long arc between fortnights. Pure TypeScript (no DOM), tested.
// Montfavet (the east of Avignon, OSM « Quartier Montfavet », 84140) is held by the rival, la Générale des Flots (parody name).
// After the 2nd finished fortnight the commune opens the DSP (délégation de service public) for Montfavet: three rounds
// (prix, investissements, engagement de rendement) against the rival, best of three. Won: Montfavet joins the map for good,
// and its tickets come every day (far away: travel times matter). Lost: the commission reopens it two fortnights later.
// No currency anywhere: the « marge » is a 3-point budget inside one tender, spent across the three rounds (a strong yield
// engagement costs marge too: the contract's penalties if it is missed). Every pick of 3 points ties at best against some
// rival style: reading the rumour wins outright, and a tie goes to a good last fortnight.

export type AoState = 'calme' | 'ouvert' | 'gagne' | 'perdu';
export type Rival = 'prix' | 'invest' | 'equi';
/** The persistent agency (survives « Nouvelle quinzaine »): the tender for now, the upgrades and qualifications later. */
export interface Agence { ao: AoState; /** fortnights finished when the state last changed */ at: number; rival?: Rival; /** stars of the last finished fortnight (tie-break) */ last?: number; /** tenders played */ tries?: number; /** best end-of-fortnight yield ever (what makes an engagement credible) */ bestY?: number }
export const agenceDefaults = (): Agence => ({ ao: 'calme', at: 0 });
/** The tender opens after this many finished fortnights; after a loss, it reopens this many fortnights later. */
export const AO_OPENS = 2, AO_RETRY = 2;
/** Tie-break: the commission favours the operator whose last fortnight reached this many stars (out of 30). */
export const AO_TIE_STARS = 24;
export const MARGE = 3;

export interface Option { id: string; label: string; line: string; cost: number; score: number }
export interface Round { id: 'prix' | 'invest' | 'rdt'; title: string; jargon: string; ask: string; options: Option[] }
/** Engagement de rendement levels (score 1/2/3); credible only if one of the player's fortnights reached it. */
export const RDT_LEVELS = [0.8, 0.82, 0.84];
export const ROUNDS: Round[] = [
  { id: 'prix', title: 'Manche 1 · Le prix', jargon: 'BPU', ask: 'Le BPU : combien tu factures chaque intervention à la commune ?', options: [
    { id: 'serre', label: 'Prix serré', line: 'Le moins cher possible. La commission adore, ta marge beaucoup moins.', cost: 2, score: 3 },
    { id: 'juste', label: 'Prix juste', line: 'Un prix honnête, sans cadeau.', cost: 1, score: 2 },
    { id: 'confort', label: 'Prix confortable', line: 'On garde de la marge. La commission fronce les sourcils.', cost: 0, score: 1 }] },
  { id: 'invest', title: 'Manche 2 · Les investissements', jargon: 'Mémoire technique', ask: 'Le mémoire technique : qu’est-ce que tu promets de faire pour le réseau de Montfavet ?', options: [
    { id: 'renouv', label: 'Renouveler 2 km de conduites', line: 'Les vieilles fontes de la route de Montfavet, changées en cinq ans.', cost: 2, score: 3 },
    { id: 'secto', label: 'Sectoriser + télérelève', line: 'Des compteurs de secteur et 400 compteurs télérelevés : on voit les fuites la nuit.', cost: 1, score: 2 },
    { id: 'mini', label: 'Le strict minimum', line: 'L’entretien prévu au contrat. Pas un mètre de plus.', cost: 0, score: 1 }] },
  { id: 'rdt', title: 'Manche 3 · L’engagement de rendement', jargon: 'Engagement de rendement', ask: 'Sur 100 litres mis dans les tuyaux, combien tu promets d’en faire arriver au robinet ?', options: RDT_LEVELS.map((v, i) => (
    { id: 'r' + Math.round(v * 100), label: `${Math.round(v * 100)}\u202F %`, line: ['Prudent. Personne ne te le reprochera.', 'Ambitieux : des pénalités au contrat si tu le rates.', 'Très ambitieux : il faut l’avoir déjà fait, et les pénalités piquent.'][i], cost: i, score: i + 1 })) },
];
/** The rival's scores per round, by style; the rumour at the start gives the style away (to a careful reader). */
export const RIVAL: Record<Rival, { scores: [number, number, number]; rumour: string; name: string }> = {
  prix: { scores: [3, 1, 2], name: 'casseur de prix', rumour: 'Au café de la gare de Montfavet, un gars de la Générale des Flots se vante : « On va passer sous tout le monde. » Leur comptable fait la tête.' },
  invest: { scores: [1, 3, 2], name: 'gros investisseur', rumour: 'La Générale des Flots a fait venir une pelleteuse neuve devant la mairie annexe, « pour la photo ». Leur mémoire technique ferait 300 pages.' },
  equi: { scores: [2, 2, 1], name: 'prudent', rumour: 'La Générale des Flots joue la prudence : ni trop cher, ni trop beau, et pas de promesse de rendement. « Un dossier propre », dit-on à la mairie annexe.' },
};
export const RIVALS = Object.keys(RIVAL) as Rival[];
export interface Picks { prix: string; invest: string; rdt: string }
export interface Verdict { rounds: { me: number; them: number; won: -1 | 0 | 1; note?: string }[]; me: number; them: number; win: boolean; tie: boolean; why: string }
const opt = (r: Round['id'], id: string) => ROUNDS.find((x) => x.id === r)!.options.find((o) => o.id === id)!;
/** Marge left after the picks made so far (negative = not allowed). */
export const margeLeft = (p: Partial<Picks>) => MARGE - (p.prix ? opt('prix', p.prix).cost : 0) - (p.invest ? opt('invest', p.invest).cost : 0) - (p.rdt ? opt('rdt', p.rdt).cost : 0);
/** Is this engagement credible? Only if one of the player's fortnights ended at that yield or above. */
export const credible = (id: string, bestYield: number) => Math.round(bestYield * 1000) >= Math.round(RDT_LEVELS[ROUNDS[2].options.findIndex((o) => o.id === id)] * 1000);
/** The commission's verdict: best of three rounds; a tie goes to the player only if the last fortnight reached AO_TIE_STARS. */
export function judge(p: Picks, rival: Rival, bestYield: number, lastStars: number): Verdict {
  const R = RIVAL[rival].scores; const ok = credible(p.rdt, bestYield);
  const mine = [opt('prix', p.prix).score, opt('invest', p.invest).score, ok ? opt('rdt', p.rdt).score : 0];
  const rounds = mine.map((m, i) => ({ me: m, them: R[i], won: (Math.sign(m - R[i]) as -1 | 0 | 1), ...(i === 2 && !ok ? { note: 'Engagement pas crédible : aucune de tes quinzaines n’a atteint ce rendement. La commission le note zéro.' } : {}) }));
  const me = rounds.filter((r) => r.won > 0).length, them = rounds.filter((r) => r.won < 0).length; const tie = me === them;
  const win = me > them || (tie && lastStars >= AO_TIE_STARS);
  const why = !tie ? (win ? `Tu remportes ${me} manche${me > 1 ? 's' : ''} sur 3.` : `La Générale des Flots remporte ${them} manche${them > 1 ? 's' : ''} sur 3.`)
    : win ? `Égalité : la commission départage sur le terrain. Ta dernière quinzaine (${lastStars} ★) fait la différence.` : `Égalité : la commission départage sur le terrain. Il fallait ${AO_TIE_STARS} ★ sur ta dernière quinzaine (tu en as ${lastStars}).`;
  return { rounds, me, them, win, tie, why };
}
/** After a fortnight's bilan (runs = finished fortnights, already counted): does the tender open now? */
export function afterBilan(a: Agence, runs: number, stars: number, r: () => number, y = 0): boolean {
  a.last = stars; a.bestY = Math.max(a.bestY ?? 0, y);
  if ((a.ao === 'calme' && runs >= AO_OPENS) || (a.ao === 'perdu' && runs >= a.at + AO_RETRY)) { a.ao = 'ouvert'; a.at = runs; a.rival = RIVALS[Math.floor(r() * RIVALS.length)]; return true; }
  return false;
}
export function settle(a: Agence, v: Verdict, runs: number) { a.ao = v.win ? 'gagne' : 'perdu'; a.at = runs; a.tries = (a.tries ?? 0) + 1; }
/** What the next fortnight knows about the arc (for the briefing news): announced, open, lost, or just won. */
export function arcOf(a: Agence, runs: number): 'annonce' | 'ouvert' | 'perdu' | 'gagne' | undefined {
  if (a.ao === 'calme') return runs === AO_OPENS - 1 ? 'annonce' : undefined;
  if (a.ao === 'gagne') return runs === a.at ? 'gagne' : undefined;
  return a.ao;
}
/** Briefing news of the arc, by day index. */
export const AO_NEWS: Record<'annonce' | 'ouvert' | 'perdu' | 'gagne', Record<number, string>> = {
  annonce: {
    1: 'Bruit de couloir : la DSP de Montfavet arrive à échéance. La Générale des Flots tient le secteur depuis douze ans.',
    4: 'Le DCE de Montfavet est en ligne. Le chef l’a imprimé : 140 pages, recto verso. Josette a sorti le surligneur.',
    7: 'La Générale des Flots a repeint ses camions en bleu « Montfavet ». Fred trouve ça un peu tôt.',
    9: 'Après le pot de ce soir, la commission ouvre les plis de Montfavet. Une belle quinzaine, ça compte.',
  },
  ouvert: {
    0: 'L’appel d’offres de Montfavet est ouvert : ton dossier attend sur le bureau du chef (bouton à l’accueil).',
  },
  perdu: {
    0: 'Montfavet reste à la Générale des Flots. Leur camion passe devant l’agence et klaxonne. Lulu fait semblant de ne pas voir.',
    5: 'Un abonné de Montfavet appelle par erreur : « Vous êtes les gentils capybaras ? » Pas encore, monsieur. Pas encore.',
    9: 'La commune de Montfavet rouvrira la DSP. Le chef garde le dossier sous le coude.',
  },
  gagne: {
    0: 'Montfavet, c’est chez nous ! Ses tickets arrivent dès demain. Le dépôt est à Courtine : une heure de route pour y aller.',
    3: 'La Générale des Flots a déposé un recours. Rejeté. Fred a acheté des croissants pour toute l’agence.',
    6: 'Les plans papier de la Générale des Flots sont enfin dans le SIG. Il manquait trois vannes. Lulu les a trouvées.',
  },
};
// Realism sources (checked 1 Nov 2026):
// DSP and its commission (CGCT L1411-5): https://www.doctrine.fr/l/texts/codes/LEGITEXT000006070633/articles/LEGIARTI000006389221
// DSP step by step (DCE, offers, negotiation, choice): https://www.haut-rhin.gouv.fr/contenu/telechargement/52587/372947/file/Les%20DSP%20-%20Proc%C3%A9dure%20normale.pdf
// DSP for drinking water (AMF guide): https://www.amf.asso.fr/documents-la-delegation-service-public-deau-potable/14382
// BPU and mémoire technique in an offer: https://entreprendre.service-public.gouv.fr/vosdroits/F32154
// Yield threshold 85 % (décret 2012-97): https://faolex.fao.org/docs/pdf/fra109347.pdf and https://services.eaufrance.fr/diagnostic-de-conformite-du-rendement
