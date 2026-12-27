// MODULE « outils » — AIDES communes aux fichiers *.spec.ts du dossier (pas un test : le nom ne finit pas par .spec.ts).
// Vocabulaire de l'appli, observé en boîte noire (playwright-cli et sondes Playwright, 04/12/2026) :
//   quatre OUTILS DE MUSIQUE s'ouvrent depuis la barre du haut (partout depuis v302 : bouton « Outils », nom accessible « Outils de musique », puis un menu
//   « Gammes et arpèges / Harmonie / Aides (cercle des quintes…) / Accordeur ») ; l'accordeur relève du module `audio`. Chaque outil est une fenêtre flottante (`.scales-panel`,
//   `.harmony-panel`, `.aides-panel`) POSÉE SUR UN VOILE (`.ctx-backdrop`) : un clic à côté ou Échap la ferme, on ne peut donc ouvrir qu'un outil à la fois. Au téléphone elle occupe tout l'écran.
//   GAMMES ET ARPÈGES : instrument (Basse, Basse 5 cordes, Guitare, Piano), tonique (12 noms), liste « Gamme ou arpège » (`.scales-picker`, « … » ajoute les gammes rares), Intervalles / Notes,
//   12 / 24 cases, largeur et hauteur du diagramme, résumé « Gamme · 7 notes / C Majeur · C D E F G A B », diagramme du manche (SVG `.fretboard-svg` : un cercle `.fretboard-note` par
//   case jouée, `-root` pour la tonique, une étiquette `.fretboard-note-label`) ou clavier de piano (`.piano-scale-svg`), dé de gammes. Réglages gardés par appareil : `trainhub.scalesPrefs.v1`.
//   HARMONIE : vues Degrés / Progressions, tonique, gamme à harmoniser, Triades / Tétrades / Ext., fenêtre « Affichage », dé d'harmonie, lecteur de grille (Lecture, tempo, boucle, décompte, clic).
//   Réglages gardés par appareil : `trainhub.harmonyPrefs.v1` (dont les progressions perso `myProgs` et l'instrument PAR ESPACE `instByWs`). AIDES : cercle des quintes (figure fixe).
//   DÉS (gammes / harmonie) : fenêtre `.dice-panel` à deux onglets depuis la v308, Tirage / Choix (préréglages en pastilles `.dp-chip`, puis un onglet par dé `.dice-par-btn` et ses choix `.dice-opt`) ; tirage SANS REMISE par dimension (un sac par dé, `trainhub.diceBag.v1`).
import type { Locator, Page } from '@playwright/test';
import { expect } from '../support/fixtures';
import { etatFiche } from '../fiche/aide-fiche';
import { auTelephone, lireEtat } from '../bibliotheque/aide-bibliotheque';

export { auTelephone, lireEtat, etatFiche };

export const CLE_GAMMES = 'trainhub.scalesPrefs.v1';
export const CLE_HARMONIE = 'trainhub.harmonyPrefs.v1';
export const CLE_SAC = 'trainhub.diceBag.v1';

/** Lit une clé de localStorage et la décode (null si absente). */
export async function lireCle(page: Page, cle: string): Promise<any> {
  return page.evaluate((c) => { const v = localStorage.getItem(c); return v === null ? null : JSON.parse(v); }, cle);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Ouvrir et fermer
// ---------------------------------------------------------------------------------------------------------------------------------
export type Outil = 'gammes' | 'harmonie' | 'aides';
const OUTILS: Record<Outil, { menu: string; panneau: string }> = {
  gammes: { menu: 'Gammes et arpèges', panneau: '.scales-panel' },
  harmonie: { menu: 'Harmonie', panneau: '.harmony-panel' },
  aides: { menu: 'Aides (cercle des quintes…)', panneau: '.aides-panel' },
};
export const panneau = (page: Page, outil: Outil) => page.locator(OUTILS[outil].panneau);
export const gammes = (page: Page) => page.locator('.scales-panel');
export const harmonie = (page: Page) => page.locator('.harmony-panel');
export const aides = (page: Page) => page.locator('.aides-panel');
export const de = (page: Page) => page.locator('.dice-panel');

export const boutonMenuOutils = (page: Page) => page.getByRole('button', { name: /^Outils de musique/ });
export async function ouvrirOutil(page: Page, outil: Outil) {
  await boutonMenuOutils(page).click();
  await page.getByRole('menuitem', { name: OUTILS[outil].menu, exact: true }).click();
  await expect(panneau(page, outil)).toBeVisible();
}
/** Ouvre l'appli sur un exercice quelconque (le fond de page ne compte pas) ; `reglages` : clés de localStorage posées avant le chargement. */
export async function ouvrirOutils(ouvrirAppli: (o?: any) => Promise<Page>, reglages: Record<string, unknown> = {}, etat: unknown = etatFiche(['Gamme'])) {
  const brut: Record<string, string> = {};
  for (const [k, v] of Object.entries(reglages)) brut[k] = typeof v === 'string' ? v : JSON.stringify(v);
  return ouvrirAppli({ accueil: 'jamais', etat, reglages: brut });
}
/** Ferme l'outil ouvert avec Échap et attend qu'il disparaisse. */
export async function fermerParEchap(page: Page, outil: Outil) {
  await page.keyboard.press('Escape');
  await expect(panneau(page, outil)).toBeHidden();
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Théorie de la musique : l'ORACLE des tests (calculs indépendants de l'appli)
// ---------------------------------------------------------------------------------------------------------------------------------
const LETTRES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const ORDRE_LETTRES = 'CDEFGAB';
/** Hauteur (0 à 11) d'un nom de note affiché par l'appli (« E♭ », « F♯ », « B𝄫 »…). */
export function hauteur(nom: string): number {
  const m = /^([A-G])([♯♭𝄪𝄫#b]*)$/u.exec(nom.trim());
  if (!m) throw new Error(`nom de note illisible : « ${nom} »`);
  let h = LETTRES[m[1]];
  for (const c of m[2]) h += c === '♯' || c === '#' ? 1 : c === '♭' || c === 'b' ? -1 : c === '𝄪' ? 2 : -2;
  return ((h % 12) + 12) % 12;
}
export const lettre = (nom: string) => ORDRE_LETTRES.indexOf(nom[0]);
const MAJEUR = [0, 2, 4, 5, 7, 9, 11];
/** Nom d'intervalle (« 1 », « ♭3 », « ♯4 », « 𝄫7 ») d'une note par rapport à la tonique, d'après leurs NOMS (lettre = numéro du degré). */
export function intervalleDe(tonique: string, note: string): string {
  const n = (lettre(note) - lettre(tonique) + 7) % 7;
  let ecart = (hauteur(note) - hauteur(tonique) - MAJEUR[n]) % 12;
  if (ecart > 6) ecart -= 12;
  if (ecart < -6) ecart += 12;
  const alt = ecart === 0 ? '' : ecart === 1 ? '♯' : ecart === -1 ? '♭' : ecart === 2 ? '♯♯' : ecart === -2 ? '♭♭' : '?';   // l'appli écrit ♭♭7 pour un intervalle, mais 𝄫 pour un nom de note
  return `${alt}${n + 1}`;
}

/** Les gammes et arpèges de la liste, avec leurs demi-tons depuis la tonique (théorie classique). `rare` : n'apparaît qu'après « … ». `n` : nombre de notes du résumé. */
export type Gamme = { nom: string; demi: number[]; rare?: boolean; arpege?: boolean };
export const GAMMES: Gamme[] = [
  { nom: 'Majeur', demi: [0, 2, 4, 5, 7, 9, 11] },
  { nom: 'Mineur naturel', demi: [0, 2, 3, 5, 7, 8, 10] },
  { nom: 'Pentatonique majeure', demi: [0, 2, 4, 7, 9] },
  { nom: 'Pentatonique mineure', demi: [0, 3, 5, 7, 10] },
  { nom: 'Blues mineur', demi: [0, 3, 5, 6, 7, 10] },
  { nom: 'Mineur harmonique', demi: [0, 2, 3, 5, 7, 8, 11] },
  { nom: 'Mineur mélodique (ascendant)', demi: [0, 2, 3, 5, 7, 9, 11] },
  { nom: 'Dorien', demi: [0, 2, 3, 5, 7, 9, 10] },
  { nom: 'Phrygien', demi: [0, 1, 3, 5, 7, 8, 10] },
  { nom: 'Lydien', demi: [0, 2, 4, 6, 7, 9, 11] },
  { nom: 'Mixolydien', demi: [0, 2, 4, 5, 7, 9, 10] },
  { nom: 'Locrien', demi: [0, 1, 3, 5, 6, 8, 10] },
  { nom: 'Triade majeure', demi: [0, 4, 7], arpege: true },
  { nom: 'Triade mineure', demi: [0, 3, 7], arpege: true },
  { nom: 'Triade diminuée', demi: [0, 3, 6], arpege: true },
  { nom: 'Triade augmentée', demi: [0, 4, 8], arpege: true },
  { nom: 'Suspendue 2 (sus2)', demi: [0, 2, 7], arpege: true },
  { nom: 'Suspendue 4 (sus4)', demi: [0, 5, 7], arpege: true },
  { nom: 'Septième majeure (maj7)', demi: [0, 4, 7, 11], arpege: true },
  { nom: 'Septième de dominante (7)', demi: [0, 4, 7, 10], arpege: true },
  { nom: 'Septième mineure (m7)', demi: [0, 3, 7, 10], arpege: true },
  { nom: 'Demi-diminuée (m7♭5)', demi: [0, 3, 6, 10], arpege: true },
  { nom: 'Diminuée 7 (dim7)', demi: [0, 3, 6, 9], arpege: true },
  { nom: 'Mineure/majeure 7 (mMaj7)', demi: [0, 3, 7, 11], arpege: true },
  { nom: 'Sixte majeure (6)', demi: [0, 4, 7, 9], arpege: true },
  { nom: 'Sixte mineure (m6)', demi: [0, 3, 7, 9], arpege: true },
  // visibles après « … »
  { nom: 'Neuvième de dominante (9)', demi: [0, 2, 4, 7, 10], rare: true, arpege: true },
  { nom: 'Neuvième majeure (maj9)', demi: [0, 2, 4, 7, 11], rare: true, arpege: true },
  { nom: 'Neuvième mineure (m9)', demi: [0, 2, 3, 7, 10], rare: true, arpege: true },
  { nom: 'Septième sus4 (7sus4)', demi: [0, 5, 7, 10], rare: true, arpege: true },
  { nom: 'Septième augmentée (7♯5)', demi: [0, 4, 8, 10], rare: true, arpege: true },
  { nom: 'Septième ♭5 (7♭5)', demi: [0, 4, 6, 10], rare: true, arpege: true },
  { nom: 'Majeure 7 ♯5 (maj7♯5)', demi: [0, 4, 8, 11], rare: true, arpege: true },
  { nom: 'Dorien ♭2 (Phrygien ♮6)', demi: [0, 1, 3, 5, 7, 9, 10], rare: true },
  { nom: 'Lydien augmenté', demi: [0, 2, 4, 6, 8, 9, 11], rare: true },
  { nom: 'Lydien dominant', demi: [0, 2, 4, 6, 7, 9, 10], rare: true },
  { nom: 'Mixolydien ♭6', demi: [0, 2, 4, 5, 7, 8, 10], rare: true },
  { nom: 'Locrien ♮2', demi: [0, 2, 3, 5, 6, 8, 10], rare: true },
  { nom: 'Altéré (Super-locrien)', demi: [0, 1, 3, 4, 6, 8, 10], rare: true },
  { nom: 'Locrien ♮6', demi: [0, 1, 3, 5, 6, 9, 10], rare: true },
  { nom: 'Ionien ♯5', demi: [0, 2, 4, 5, 8, 9, 11], rare: true },
  { nom: 'Dorien ♯4', demi: [0, 2, 3, 6, 7, 9, 10], rare: true },
  { nom: 'Phrygien dominant (flamenco)', demi: [0, 1, 4, 5, 7, 8, 10], rare: true },
  { nom: 'Lydien ♯2', demi: [0, 3, 4, 6, 7, 9, 11], rare: true },
  { nom: 'Ultra-locrien (Locrien ♭♭7)', demi: [0, 1, 3, 4, 6, 8, 9], rare: true },
  { nom: 'Blues majeur', demi: [0, 2, 3, 4, 7, 9], rare: true },
  { nom: 'Gamme par tons', demi: [0, 2, 4, 6, 8, 10], rare: true },
  { nom: 'Diminuée (ton – demi-ton)', demi: [0, 2, 3, 5, 6, 8, 9, 11], rare: true },
  { nom: 'Diminuée (demi-ton – ton)', demi: [0, 1, 3, 4, 6, 7, 9, 10], rare: true },
  { nom: 'Bebop dominante', demi: [0, 2, 4, 5, 7, 9, 10, 11], rare: true },
  { nom: 'Bebop majeure', demi: [0, 2, 4, 5, 7, 8, 9, 11], rare: true },
  { nom: 'Chromatique', demi: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], rare: true },
  { nom: 'Hongroise mineure', demi: [0, 2, 3, 6, 7, 8, 11], rare: true },
  { nom: 'Double harmonique (byzantine)', demi: [0, 1, 4, 5, 7, 8, 11], rare: true },
  { nom: 'Napolitaine mineure', demi: [0, 1, 3, 5, 7, 8, 11], rare: true },
  { nom: 'Napolitaine majeure', demi: [0, 1, 3, 5, 7, 9, 11], rare: true },
  { nom: 'Persane', demi: [0, 1, 4, 5, 6, 8, 11], rare: true },
  { nom: 'Hirajoshi (japonaise)', demi: [0, 2, 3, 7, 8], rare: true },
  { nom: 'In-sen (japonaise)', demi: [0, 1, 5, 7, 10], rare: true },
  { nom: 'Iwato (japonaise)', demi: [0, 1, 5, 6, 10], rare: true },
  { nom: 'Pentatonique suspendue (égyptienne)', demi: [0, 2, 5, 7, 10], rare: true },
];
/** Le genre annoncé dans le résumé : « Triade », « Tétrade », « Arpège » (5 notes), « Pentatonique », sinon « Gamme ». */
export const genre = (g: Gamme) => (g.demi.length === 3 ? 'Triade' : g.demi.length === 4 ? 'Tétrade' : g.arpege ? 'Arpège' : g.demi.length === 5 ? 'Pentatonique' : 'Gamme');
export const gammeNommee = (nom: string) => GAMMES.find((g) => g.nom === nom)!;
export const COURANTES = GAMMES.filter((g) => !g.rare);
export const NOMS_TONIQUES = ['C', 'C♯ / D♭', 'D', 'D♯ / E♭', 'E', 'F', 'F♯ / G♭', 'G', 'G♯ / A♭', 'A', 'A♯ / B♭', 'B'];

/** Accordage des instruments, de la corde la plus GRAVE (en bas du dessin) à la plus aiguë. */
export const ACCORDAGES: Record<string, number[]> = { bass4: [4, 9, 2, 7], bass5: [11, 4, 9, 2, 7], guitar: [4, 9, 2, 7, 11, 4] };
export const NOMS_INSTRUMENTS: Record<string, string> = { bass4: 'Basse', bass5: 'Basse 5 cordes', guitar: 'Guitare', piano: 'Piano' };

// ---------------------------------------------------------------------------------------------------------------------------------
// Gammes et arpèges : lire l'écran
// ---------------------------------------------------------------------------------------------------------------------------------
export const choixInstrument = (p: Locator) => p.getByLabel('Instrument', { exact: true });
export const choixTonique = (p: Locator) => p.getByLabel('Tonique', { exact: true });
export const boutonGamme = (p: Locator) => p.getByRole('button', { name: 'Gamme ou arpège', exact: true });
export const liste = (page: Page) => page.locator('.scales-picker');
export const resume = (page: Page) => gammes(page).locator('.scales-summary');
export const diagramme = (p: Locator) => p.locator('.scales-diagrams svg').first();

/** Choisit instrument, tonique (rang 0 à 11), gamme (nom exact de la liste) dans la fenêtre « Gammes et arpèges ». */
export async function regler(page: Page, o: { instrument?: string; tonique?: number; gamme?: string; mode?: 'Notes' | 'Intervalles'; cases?: '12' | '24' }) {
  const p = gammes(page);
  if (o.instrument) await choixInstrument(p).selectOption(o.instrument);
  if (o.tonique !== undefined) await choixTonique(p).selectOption(String(o.tonique));
  if (o.gamme) {
    await boutonGamme(p).click();
    const item = liste(page).getByRole('option', { name: o.gamme, exact: true });
    if (!(await item.isVisible().catch(() => false))) {
      await page.keyboard.press('Escape');
      await expect(liste(page)).toBeHidden();
      await p.locator('.scales-more-btn').click();
      await boutonGamme(p).click();
    }
    await liste(page).getByRole('option', { name: o.gamme, exact: true }).click();
    await expect(liste(page)).toBeHidden();
  }
  if (o.mode) await p.getByRole('button', { name: o.mode, exact: true }).click();
  if (o.cases) await p.getByRole('button', { name: o.cases, exact: true }).click();
}

export type Case = { corde: number; casee: number; etiquette: string; racine: boolean; classe: string };
/** Les cases colorées d'un diagramme de manche : n° de corde (0 = la plus grave), n° de case (0 = corde à vide), texte, tonique ?, classes. */
export async function lireManche(svg: Locator): Promise<{ cordes: number; cases: Case[] }> {
  return svg.evaluate((s) => {
    const cordes = [...s.querySelectorAll('.fretboard-string')].map((l) => +l.getAttribute('y1')!).sort((a, b) => b - a);
    const nutX = Math.min(...[...s.querySelectorAll('.fretboard-string')].map((l) => +l.getAttribute('x1')!));
    const frettes = [...s.querySelectorAll('.fretboard-fret')].map((l) => +l.getAttribute('x1')!).sort((a, b) => a - b);
    const textes = [...s.querySelectorAll('text.fretboard-note-label')] as SVGTextElement[];
    const cases = ([...s.querySelectorAll('circle')] as SVGCircleElement[]).filter((c) => !c.classList.contains('fretboard-inlay')).map((c) => {
      const cx = +c.getAttribute('cx')!, cy = +c.getAttribute('cy')!;
      const t = textes.find((x) => Math.abs(+x.getAttribute('x')! - cx) < 0.5 && Math.abs(+x.getAttribute('y')! - cy) < 0.5);
      const corde = cordes.findIndex((y) => Math.abs(y - cy) < 0.5);
      const casee = cx < nutX ? 0 : frettes.filter((x) => x < cx).length + 1;
      return { corde, casee, etiquette: t?.textContent ?? '', racine: c.classList.contains('fretboard-note-root'), classe: c.getAttribute('class') || '' };
    });
    return { cordes: cordes.length, cases };
  });
}
/** Les cases attendues pour un ensemble de hauteurs : chaque (corde, case) dont la note est dans l'ensemble. `max` : dernière case dessinée. */
export function casesAttendues(instrument: string, hauteurs: number[], max = 12): string[] {
  const res: string[] = [];
  ACCORDAGES[instrument].forEach((ouverte, corde) => { for (let f = 0; f <= max; f++) if (hauteurs.includes((ouverte + f) % 12)) res.push(`${corde}:${f}`); });
  return res.sort();
}
export const cle = (c: Case) => `${c.corde}:${c.casee}`;

/** Le résumé « C Majeur · C D E♭ … » : tonique, nom, notes. */
export async function lireResume(page: Page): Promise<{ type: string; titre: string; notes: string[] }> {
  const p = gammes(page);
  const type = (await p.locator('.scales-kind').first().innerText()).trim();
  const titre = (await p.locator('.scales-summary strong').first().innerText()).trim();
  const tout = (await p.locator('.scales-summary').first().innerText()).replace(/\s+/g, ' ');
  const apres = tout.split('·').slice(2).join('·');   // « Gamme · 7 notes C Majeur · C D E F G A B »
  const notes = (apres.trim().split(/\s+/)).filter((x) => /^[A-G][♯♭𝄪𝄫]*$/u.test(x));
  return { type, titre, notes };
}

export type Touche = { blanche: boolean; hauteur: number; active: boolean; racine: boolean; etiquette: string; classe: string };
/** Les touches d'un clavier de piano dessiné (`.piano-scale-svg`) : hauteur déduite de la POSITION de la touche. */
export async function lireClavier(svg: Locator): Promise<Touche[]> {
  return svg.evaluate((s) => {
    const blanches = [0, 2, 4, 5, 7, 9, 11];
    const chemins = [...s.querySelectorAll('path')] as SVGPathElement[];
    const textes = [...s.querySelectorAll('text.piano-key-label')] as SVGTextElement[];
    const largeur = 36;
    return chemins.map((p) => {
      const d = p.getAttribute('d')!;
      const x0 = +/^M([\d.]+),/.exec(d)![1];
      const blanche = p.classList.contains('piano-key-white');
      const h = blanche ? blanches[Math.round(x0 / largeur) % 7] : (blanches[(Math.round((x0 + 11.16) / largeur) - 1) % 7] + 1) % 12;
      const centre = blanche ? x0 + 17.5 : x0 + 11.16;
      const t = textes.find((x) => Math.abs(+x.getAttribute('x')! - centre) < 1);
      return { blanche, hauteur: h, active: p.classList.contains('piano-key-active'), racine: p.classList.contains('piano-key-root'), etiquette: t?.textContent ?? '', classe: p.getAttribute('class') || '' };
    });
  });
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Harmonie : lire l'écran
// ---------------------------------------------------------------------------------------------------------------------------------
export const vueHarmonie = (page: Page, vue: 'Degrés' | 'Progressions') => harmonie(page).locator('.harm-views').getByRole('button', { name: vue, exact: true });
export const choixGammeHarmonie = (p: Locator) => p.getByLabel('Gamme à harmoniser', { exact: true });
export const choixProgression = (p: Locator) => p.getByLabel('Progression', { exact: true });
export const tailleAccords = (p: Locator, t: 'Triades' | 'Tétrades' | 'Ext.') => p.locator('.harm-size-seg').getByRole('button', { name: t, exact: true });
export const degres = (p: Locator) => p.locator('.harm-deg');
export const cellules = (p: Locator) => p.locator('.harm-grid .harm-cell');
/** Les degrés affichés : « numéral / symbole / notes ». */
export async function lireDegres(p: Locator): Promise<Array<{ numeral: string; symbole: string; notes: string[] }>> {
  return degres(p).evaluateAll((l) => l.map((e) => ({ numeral: e.querySelector('.harm-deg-num')!.textContent!.trim(), symbole: e.querySelector('.harm-deg-sym')!.textContent!.trim(), notes: e.querySelector('.harm-deg-notes')!.textContent!.trim().split(/\s+/) })));
}
export async function ouvrirHarmonie(page: Page, vue: 'Degrés' | 'Progressions' = 'Degrés') {
  await ouvrirOutil(page, 'harmonie');
  if (vue === 'Progressions') await vueHarmonie(page, vue).click();
  await expect(vueHarmonie(page, vue)).toHaveClass(/scales-chip-active/);
}

/** Accord d'un degré d'après les hauteurs de la gamme (indépendant de l'appli) : suffixe en tétrade (7e) ou en triade. */
export function qualiteAccord(gamme: number[], degre: number, tetrade: boolean): { suffixe: string; num: string } {
  const note = (k: number) => gamme[(degre + k) % gamme.length];
  const iv = (k: number) => (note(k) - note(0) + 12) % 12;
  const tierce = iv(2), quinte = iv(4), septieme = tetrade ? iv(6) : -1;
  let suffixe: string;
  if (!tetrade) suffixe = tierce === 4 && quinte === 7 ? '' : tierce === 3 && quinte === 7 ? 'm' : tierce === 3 && quinte === 6 ? 'dim' : tierce === 4 && quinte === 8 ? 'aug' : '?';
  else {
    const s = `${tierce}-${quinte}-${septieme}`;
    suffixe = ({ '4-7-11': 'maj7', '4-7-10': '7', '3-7-10': 'm7', '3-6-10': 'm7♭5', '3-6-9': 'dim7', '3-7-11': 'm(maj7)', '4-8-11': 'maj7♯5', '4-8-10': '7♯5' } as Record<string, string>)[s] ?? '?';
  }
  return { suffixe, num: '' };
}
export const ROMAINS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
/** Numéral d'un degré : accident (par rapport à la gamme majeure) + chiffre romain + suffixe de qualité (« IIm7 », « ♭III+ », « VII° », « Idim7 »). */
export function numeral(gamme: number[], degre: number, tetrade: boolean): string {
  let ecart = ((gamme[degre] - gamme[0] + 12) % 12) - MAJEUR[degre];
  if (ecart > 6) ecart -= 12;
  if (ecart < -6) ecart += 12;
  const alt = ecart === 0 ? '' : ecart === -1 ? '♭' : ecart === 1 ? '♯' : ecart === -2 ? '𝄫' : '𝄪';
  const { suffixe } = qualiteAccord(gamme, degre, tetrade);
  const sfx = !tetrade ? ({ '': '', m: 'm', dim: '°', aug: '+' } as Record<string, string>)[suffixe] : suffixe;
  return `${alt}${ROMAINS[degre]}${sfx}`;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Dés
// ---------------------------------------------------------------------------------------------------------------------------------
export const ongletDe = (page: Page, nom: 'Tirage' | 'Choix') => de(page).locator('.dice-views').getByRole('tab', { name: nom, exact: true });
/** « Choix » : l'onglet d'un dé (« Tonalité », « Gamme ou mode », « Progression »…), avec son nombre de choix en dessous. */
export const ongletChoix = (page: Page, nom: string) => de(page).locator('.dice-par').getByRole('tab', { name: new RegExp(`^${nom}`) });
export async function ouvrirChoix(page: Page, nom: string) { await ongletDe(page, 'Choix').click(); await ongletChoix(page, nom).click(); }
/** Une case de l'onglet ouvert (« C », « Majeur (ionien) »…). */
export const caseDe = (page: Page, nom: string) => de(page).locator('.dice-opt').filter({ has: page.locator('.dice-name', { hasText: new RegExp(`^${nom.replace(/[()/]/g, '\\$&')}$`) }) });
/** L'interrupteur « Tirer une tonalité », « Tirer une gamme ou un mode »… de l'onglet ouvert. */
export const interrupteurDe = (page: Page) => de(page).getByRole('switch');
/** La case d'un groupe (« Gammes », « Modes du majeur »…) : coche ou décoche tout le groupe. */
export const groupeDe = (page: Page, titre: string) => de(page).getByRole('checkbox', { name: `${titre} : tout cocher`, exact: true });
export const prereglageDe = (page: Page, nom: string) => de(page).locator('.dp-chip').filter({ hasText: new RegExp(`^${nom}$`) });
export const garderDe = (page: Page, dé: string) => de(page).locator(`.dice-card-${dé} .dice-keep`);
/** Ce que le dé tire en ce moment (ligne du haut du Tirage : nom des choix, puis leur contenu). */
export const resumeChoix = (page: Page) => de(page).locator('.dice-what');
export const tirer = (page: Page) => de(page).locator('.dice-go');
export const tirage = (page: Page) => de(page).locator('.dice-sum-big');
/** Tire n fois et rend le résumé de chaque tirage (« D♭ · Pentatonique majeure »). */
export async function tirerN(page: Page, n: number): Promise<string[]> {
  const res: string[] = [];
  for (let i = 0; i < n; i++) {
    const avant = res.length ? res[res.length - 1] : null;
    await tirer(page).click();
    await expect(tirage(page)).toHaveText(/\S/);
    // le résumé précédent est remplacé (sans remise : deux tirages de suite ne sont jamais identiques avec plusieurs tonalités)
    if (avant !== null) await expect.poll(async () => (await tirage(page).innerText()).trim()).not.toBe(avant);
    res.push((await tirage(page).innerText()).trim());
  }
  return res;
}
