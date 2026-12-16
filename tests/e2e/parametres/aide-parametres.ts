// MODULE « parametres » — AIDES communes aux fichiers *.spec.ts du dossier (pas un test : le nom ne finit pas par .spec.ts).
// Vocabulaire de l'appli, observé en boîte noire (sondes Playwright, 16/12/2026) :
//   PARAMÈTRES (bouton du haut « Paramètres », `.settings-panel`, fenêtre flottante déplaçable et redimensionnable ; plein écran au téléphone) : titre « Paramètres », ampoule « Raccourcis et astuces », sept ONGLETS (`role=tab`, `.settings-tab`)
//   dans l'ordre Affichage, Métronome, Sessions, Vidéos, Images, Données, Avancé ; chaque page (`role=tabpanel`, `.settings-page`) est une suite de CARTES (`.settings-card`, titre `.settings-card-title`) qui contiennent des LIGNES (`.settings-field` : nom
//   `.settings-field-label` à gauche, réglage à droite ; `.settings-action` : ligne cliquable « › »). Réglages : choix à segments (`role=radio`), pastilles de couleur (`role=radio`, nom = couleur), interrupteurs (`role=switch`), listes (`<select>`).
//   Fermer : bouton « Fermer », Échap, clic à côté (voile `.ctx-backdrop`). L'onglet ouvert est retenu EN MÉMOIRE seulement (réouverture dans la même page = même onglet ; après rechargement = le premier).
//   OÙ VIT CHAQUE RÉGLAGE : propres à l'APPAREIL (localStorage, jamais envoyés au compte) = thème `trainhub.theme.v1`, halo `trainhub.halo.v1`, verre `trainhub.glass.v1` + `trainhub.glassBg.v1`, tailles d'images `trainhub.imgSize.{ex,gs}.v1`,
//   son d'alerte `trainhub.alertSound.v1`, écran allumé `trainhub.keepAwake.v1`, ordre des onglets `trainhub.tabOrder.v1`, taille et place des fenêtres `trainhub.panelSizes.v1` / `trainhub.panelPos.v1` ; synchronisés avec l'ÉTAT (`trainhub.v1`) =
//   `settings.appearance` (jeu de couleurs, teinte, taille du texte, densité, disposition, compteurs, métronome : position / taille) et `settings.prefs` (pas du tempo, durée par défaut, chrono, alerte, noms de notes, plafond du compte).
//   Déjà couvert ailleurs (ne pas refaire) : Position / Taille / Son du clic / Pas des gros boutons / Suivre l'exercice / Bouée / Son de secours / Journal du son (`metronome`), onglet Vidéos (`video/parametres.spec.ts`), onglet Données (`donnees`).
//   Absents de l'appli (constaté) : choix de la LANGUE (tout est en français, `<html lang="fr">`), page « À propos », numéro de version affiché, bouton de réinitialisation des réglages.
import type { Locator, Page } from '@playwright/test';
import { expect } from '../support/fixtures';
import { auTelephone, lireEtat } from '../bibliotheque/aide-bibliotheque';
import { etatFiche } from '../fiche/aide-fiche';

export { auTelephone, lireEtat, etatFiche };

export const ONGLETS = ['Affichage', 'Métronome', 'Sessions', 'Vidéos', 'Images', 'Données', 'Avancé'] as const;
export type Onglet = typeof ONGLETS[number];

export const CLES = {
  theme: 'trainhub.theme.v1', halo: 'trainhub.halo.v1', verre: 'trainhub.glass.v1', fondVerre: 'trainhub.glassBg.v1',
  imageExercices: 'trainhub.imgSize.ex.v1', imageSessions: 'trainhub.imgSize.gs.v1', sonAlerte: 'trainhub.alertSound.v1',
  ecranAllume: 'trainhub.keepAwake.v1', ordreOnglets: 'trainhub.tabOrder.v1', tailles: 'trainhub.panelSizes.v1', positions: 'trainhub.panelPos.v1',
} as const;

const echapper = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const exact = (t: string | RegExp) => (typeof t === 'string' ? new RegExp(`^${echapper(t)}$`) : t);

// ---------------------------------------------------------------------------------------------------------------------------------
// États de départ
// ---------------------------------------------------------------------------------------------------------------------------------
/** Six chapitres (de quoi voir le jeu de couleurs revenir au 7ᵉ) dans l'espace « Basse », dont « Technique » avec un sous-dossier. Les couleurs de départ sont celles du jeu « Flashy ». */
export function etatChapitres(n = 6, extra: Record<string, unknown> = {}) {
  const flashy = ['#00e676', '#a259ff', '#ff3d9a', '#00d9ff', '#ff9100', '#ff4d4d'];
  const noms = ['Technique', 'Rythme', 'Lecture', 'Oreille', 'Improvisation', 'Répertoire', 'Théorie', 'Posture'];
  const maintenant = Date.now();
  const categories = Array.from({ length: n }, (_, i) => ({
    id: `ch-${i}`, name: noms[i], color: flashy[i % 6], folders: i === 0 ? [{ id: 'do-rythme', name: 'Rythmes', folders: [], exercises: [{ id: 'ex-croches', title: 'Croches', notes: '', collapsed: true, updatedAt: maintenant }, { id: 'ex-triolets', title: 'Triolets', notes: '', collapsed: true, updatedAt: maintenant }] }, { id: 'do-vide', name: 'Vide', folders: [], exercises: [] }] : [],
    exercises: i === 0 ? [{ id: 'ex-gamme', title: 'Gamme', notes: '', collapsed: true, updatedAt: maintenant }] : [],
  }));
  return { instruments: [{ id: 'esp-0', name: 'Basse', categories }], activeInstrumentId: 'esp-0', updatedAt: maintenant, ...(Object.keys(extra).length ? { settings: extra } : {}) };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Le panneau
// ---------------------------------------------------------------------------------------------------------------------------------
export const panneau = (page: Page) => page.locator('.settings-panel');
export const boutonParametres = (page: Page) => page.getByRole('button', { name: 'Paramètres', exact: true });
export const onglet = (page: Page, nom: string) => panneau(page).getByRole('tab', { name: nom, exact: true });
export const pageOuverte = (page: Page) => panneau(page).getByRole('tabpanel');
export const boutonFermer = (page: Page) => panneau(page).getByRole('button', { name: 'Fermer', exact: true });
export const ampoule = (page: Page) => panneau(page).getByRole('button', { name: 'Raccourcis et astuces' });

/** Ouvre Paramètres (s'il ne l'est pas) puis, si on le demande, un onglet. `horloge` : la page tourne sous `page.clock` figée, l'ouverture (animation par minuterie) a besoin qu'on laisse passer un instant. */
export async function ouvrirReglages(page: Page, nom?: string, horloge = false) {
  if (!(await panneau(page).isVisible())) {
    await boutonParametres(page).click();
    if (horloge) await page.clock.runFor(500);
  }
  await expect(panneau(page)).toBeVisible();
  if (nom) {
    await onglet(page, nom).click();
    await expect(onglet(page, nom)).toHaveAttribute('aria-selected', 'true');
  }
}
export async function fermerReglages(page: Page) {
  await boutonFermer(page).click();
  await expect(panneau(page)).toBeHidden();
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Les lignes
// ---------------------------------------------------------------------------------------------------------------------------------
/** La ligne de réglage de l'onglet affiché (nom exact). */
export const ligne = (page: Page, nom: string | RegExp) => pageOuverte(page).locator('.settings-field').filter({ has: page.locator('.settings-field-label', { hasText: exact(nom) }) });
/** Une ligne cliquable (Exporter, Journal du son…). */
export const action = (page: Page, nom: string | RegExp) => pageOuverte(page).locator('.settings-action').filter({ has: page.locator('.settings-action-title', { hasText: exact(nom) }) });
export const choix = (page: Page, nom: string, valeur: string) => ligne(page, nom).getByRole('radio', { name: valeur, exact: true });
export const interrupteur = (page: Page, nom: string) => ligne(page, nom).getByRole('switch');
export const liste = (page: Page, nom: string) => ligne(page, nom).getByRole('combobox');
/** Une pastille de couleur d'une ligne (« Couleur du fond » › « Bleu »). */
export const pastille = (page: Page, nom: string, couleur: string) => ligne(page, nom).getByRole('radio', { name: couleur, exact: true });
/** Noms des cartes et des lignes de l'onglet affiché, dans l'ordre. */
export const cartes = (page: Page) => pageOuverte(page).locator('.settings-card-title').allTextContents();
export const nomsDesLignes = (page: Page) => pageOuverte(page).locator('.settings-field-label, .settings-action-title').allTextContents();
/** Libellés des options d'une liste déroulante. */
export const optionsDe = (l: Locator) => l.locator('option').allInnerTexts();
/** Un interrupteur est-il allumé ? (`aria-checked`) */
export async function estAllume(l: Locator): Promise<boolean> { return (await l.getAttribute('aria-checked')) === 'true'; }
/** Le segment coché d'une ligne à choix. */
export async function choisi(page: Page, nom: string): Promise<string> {
  const coches = ligne(page, nom).locator('[role=radio][aria-checked=true]');
  await expect(coches).toHaveCount(1);
  return (await coches.innerText()).trim();
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Lectures
// ---------------------------------------------------------------------------------------------------------------------------------
export const memoire = (page: Page, cle: string): Promise<string | null> => page.evaluate((k) => localStorage.getItem(k), cle);
export const reglageJson = async (page: Page, cle: string): Promise<any> => { const t = await memoire(page, cle); return t == null ? null : JSON.parse(t); };
export const racine = (page: Page, attribut: string): Promise<string | null> => page.evaluate((a) => document.documentElement.getAttribute(a), attribut);
export const prefsEnregistrees = async (page: Page) => (await lireEtat(page))?.settings?.prefs;
export const apparenceEnregistree = async (page: Page) => (await lireEtat(page))?.settings?.appearance;
/** `updatedAt` de l'état enregistré : ce qui décide « le plus récent gagne » à la synchro. */
export const dateEtat = async (page: Page): Promise<number> => (await lireEtat(page))?.updatedAt ?? 0;

/** Couleur calculée (r, g, b) d'une propriété. */
export async function rgbDe(l: Locator, propriete = 'backgroundColor'): Promise<[number, number, number]> {
  return l.evaluate((el, p) => { const m = /(\d+(?:\.\d+)?)[ ,]+(\d+(?:\.\d+)?)[ ,]+(\d+(?:\.\d+)?)/.exec(getComputedStyle(el as Element)[p as any] as string)!; return [Number(m[1]), Number(m[2]), Number(m[3])] as [number, number, number]; }, propriete);
}
/** Luminance relative (0 = noir, 1 = blanc) d'un [r, g, b] 0-255. */
export const luminance = ([r, g, b]: [number, number, number]) => { const f = (c: number) => { const x = c / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };

// ---------------------------------------------------------------------------------------------------------------------------------
// Oracle de couleurs : conversion sRGB → OKLCH (formules publiées de B. Ottosson), INDÉPENDANTE du code de l'appli, pour vérifier la teinte
// et la clarté des six nuances du jeu « Monochrome ».
// ---------------------------------------------------------------------------------------------------------------------------------
export function hexVersOklch(hex: string): { L: number; C: number; h: number } {
  const n = parseInt(hex.replace('#', ''), 16);
  const lin = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => { const x = c / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
  const [r, g, b] = lin;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  return { L, C: Math.hypot(a, bb), h: ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360 };
}
/** Écart entre deux angles de teinte (0 à 180°). */
export const ecartTeinte = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
/** Couleur CSS « rgb(…) » ou « #rrggbb » → « #rrggbb ». */
export function enHex(css: string): string {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(css);
  if (m) return '#' + [m[1], m[2], m[3]].map((x) => Number(x).toString(16).padStart(2, '0')).join('');
  return css.toLowerCase();
}

/** Les couleurs enregistrées des chapitres du premier espace, dans l'ordre. */
export async function couleursEnregistrees(page: Page): Promise<string[]> {
  const e = await lireEtat(page);
  return (e.instruments[0].categories as any[]).map((c) => String(c.color).toLowerCase());
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Espions (à installer AVANT d'ouvrir l'appli)
// ---------------------------------------------------------------------------------------------------------------------------------
/** Note chaque oscillateur Web Audio démarré par la page : `{ f: fréquence posée, type }` dans `window.__osc`. Sert aux sons d'alerte (pas de mesure du signal). */
export async function espionnerOscillateurs(page: Page) {
  await page.addInitScript(() => {
    const journal: Array<{ f: number; type: string }> = ((window as any).__osc = []);
    const O: any = (window as any).OscillatorNode?.prototype;
    if (!O) return;
    const depart = O.start;
    O.start = function (...a: any[]) { journal.push({ f: this.frequency.value, type: this.type }); return depart.apply(this, a); };
  });
}
export const oscillateurs = (page: Page): Promise<Array<{ f: number; type: string }>> => page.evaluate(() => ((window as any).__osc || []).slice());
export const viderOscillateurs = (page: Page) => page.evaluate(() => { ((window as any).__osc || []).length = 0; });

/** Remplace le verrou d'écran du navigateur par un faux : `window.__verrou` = { demandes, liberations } ; ou le retire (`supporte: false`) pour simuler un navigateur sans verrou. */
export async function fauxVerrouEcran(page: Page, supporte = true) {
  await page.addInitScript((ok) => {
    if (!ok) { Object.defineProperty(navigator, 'wakeLock', { value: undefined, configurable: true }); return; }
    const v = ((window as any).__verrou = { demandes: 0, liberations: 0 });
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => { v.demandes++; const ecouteurs: Array<() => void> = []; return { released: false, release: async () => { v.liberations++; ecouteurs.forEach((f) => f()); }, addEventListener: (_: string, f: () => void) => { ecouteurs.push(f); } }; } } });
  }, supporte);
}
export const verrou = (page: Page): Promise<{ demandes: number; liberations: number }> => page.evaluate(() => (window as any).__verrou);
