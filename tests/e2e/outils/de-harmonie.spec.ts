// MODULE « outils » — DÉ D'HARMONIE (bouton « Dé » de l'outil Harmonie) : tire une tonalité, une progression, un type d'accords, une consigne à jouer et une aide, SANS REMISE par dimension, selon un NIVEAU
// (1 Découverte à 4 Avancé) ou un préréglage ; « Voir dans Harmonie » applique le tirage à l'outil ; « Revenir à mes réglages » le défait. Observé le 04/12/2026 ; nombre de tirages possibles =
// tonalités × types d'accords × couples (progression, consigne) qui vont ensemble : une consigne propre aux gammes harmonisées n'est tirée qu'avec une grille qui parcourt les degrés (v307).
import { test, expect } from '../support/fixtures';
import { choixProgression, de, harmonie, hauteur, lireCle, ongletDe, ouvrirHarmonie, ouvrirOutils, tirer, CLE_HARMONIE } from './aide-outils';
import type { Page } from '@playwright/test';

const pop = (page: Page) => page.locator('.harm-pop');
const rubrique = (page: Page, nom: string) => de(page).locator('.dice-rub', { hasText: nom });
const compte = (page: Page) => de(page).locator('.dice-count');
async function ouvrirDeHarmonie(page: Page) { await ouvrirHarmonie(page); await harmonie(page).locator('.harm-dice-btn').click(); await expect(de(page)).toBeVisible(); }
async function niveau(page: Page, nom: string) { await ongletDe(page, 'Préréglages').click(); await de(page).locator('.dice-hist-item', { hasText: nom }).click(); await ongletDe(page, 'Tirage').click(); }
type Tirage = { cle: string; prog: string; accords: string; consigne: string; aide: string };
async function lire(page: Page): Promise<Tirage> {
  const v = (c: string) => de(page).locator(`.dice-card-${c} .dice-card-val`).innerText().then((t) => t.trim());
  return { cle: await v('key'), prog: await v('prog'), accords: await v('chord'), consigne: await v('cons'), aide: await v('aid') };
}
async function tirerN(page: Page, n: number): Promise<Tirage[]> { const r: Tirage[] = []; for (let i = 0; i < n; i++) { await tirer(page).click(); await expect(de(page).locator('.dice-card-key')).toBeVisible(); r.push(await lire(page)); } return r; }
/** Les noms de progression d'un niveau, tels que la liste de l'outil les écrit, sans le genre entre parenthèses. */
const nomsDuNiveau = (page: Page, rang: number) => choixProgression(harmonie(page)).locator('optgroup').nth(rang).locator('option').evaluateAll((l) => l.map((o) => o.textContent!.trim()));

test.describe('Outils : dé d\'harmonie @outils', () => {
  test('le bouton « Dé » ouvre « Dé d\'harmonie » : niveau 1 par défaut, aucun tirage, 948 tirages possibles @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDeHarmonie(page);
    await expect(de(page).locator('.dice-title')).toHaveText('Dé d\'harmonie');
    await expect(de(page).getByRole('tab')).toHaveText(['Tirage', 'Réglages', 'Préréglages']);
    await expect(de(page).locator('.harm-level-txt')).toHaveText('Niveau 1 · Découverte · consignes pour la basse');
    await expect(de(page).locator('.dice-empty-title')).toHaveText('Pas encore de tirage');
    await expect(compte(page)).toHaveText('Tire : tonalité, progression, accords, consigne · 948 tirages possibles');
  });

  test('un tirage de niveau 1 : tonalité majeure, une grille du niveau 1, triades, une consigne, le diagramme complet @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    const niv1 = await nomsDuNiveau(page, 0);   // « I - IV - V - I (classique) » : le dé écrit le nom sans le genre
    await harmonie(page).locator('.harm-dice-btn').click();
    for (const t of await tirerN(page, 10)) {
      expect(t.cle).toMatch(/^[A-G][♯♭]?(\/[A-G][♯♭])? majeur$/);
      expect(niv1.some((n) => n === t.prog || n.startsWith(`${t.prog} (`)), `grille « ${t.prog} » dans ${niv1.join(' ; ')}`).toBe(true);
      expect(t.accords).toBe('Triades');
      expect(t.aide).toBe('Diagramme complet');
      expect(t.consigne.length).toBeGreaterThan(3);
    }
  });

  test('SANS REMISE : 12 tirages = les 12 tonalités ; 13 tirages = les 13 grilles @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDeHarmonie(page);
    const t = await tirerN(page, 13);
    expect(new Set(t.slice(0, 12).map((x) => x.cle.split('/')[0].replace(/ majeur$/, '')).map(hauteur)).size, t.slice(0, 12).map((x) => x.cle).join(' ; ')).toBe(12);
    expect(new Set(t.map((x) => x.prog)).size, t.map((x) => x.prog).join(' ; ')).toBe(13);
  });

  test('les quatre niveaux : nombre de tirages possibles, type d\'accords et aide propres à chacun @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDeHarmonie(page);
    const attendu: Array<[string, string, string, string]> = [
      ['Niveau 1 · Découverte', '948', 'Triades', 'Diagramme complet'],
      ['Niveau 2 · Base', '2 376', 'Tétrades', 'Notes-cibles seules'],
      ['Niveau 3 · Intermédiaire', '2 556', 'Tétrades', 'Masqué'],
      ['Niveau 4 · Avancé', '10 440', 'Tétrades, Extensions', 'Aucune aide'],
    ];
    for (const [nom, n, accords, aide] of attendu) {
      await niveau(page, nom);
      await expect(compte(page)).toContainText(`${n} tirages possibles`);
      await expect(de(page).locator('.harm-level-txt')).toContainText(nom);
      await ongletDe(page, 'Réglages').click();
      await expect(rubrique(page, 'Accords possibles')).toContainText(accords);
      await expect(rubrique(page, 'Aide affichée')).toContainText(aide);
      await ongletDe(page, 'Tirage').click();
    }
  });

  test('le nombre de tirages possibles ne compte que les consignes jouables avec la grille (niveaux 1, 2, 3, 4) et « Gamme harmonisée »', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDeHarmonie(page);
    // grilles du niveau qui ne parcourent pas les degrés × consignes réservées aux gammes harmonisées : ces couples ne sortent jamais
    const exclus: Record<string, number> = { 'Niveau 1 · Découverte': 12 * 1, 'Niveau 2 · Base': 14 * 3, 'Niveau 3 · Intermédiaire': 9 * 3, 'Niveau 4 · Avancé': 15 * 3, 'Gamme harmonisée': 0 };
    for (const nom of Object.keys(exclus)) {
      await niveau(page, nom);
      await ongletDe(page, 'Réglages').click();
      const nb = async (r: string) => Number((await rubrique(page, r).innerText()).match(/(\d+)\s*(progression|consigne)/)![1]);
      const cles = Number((await rubrique(page, 'Tonalités possibles').innerText()).match(/(\d+) sur 12/)![1]);
      const progs = await nb('Progressions possibles'), cons = await nb('Consignes possibles');
      const types = (await rubrique(page, 'Accords possibles').innerText()).split(',').length;
      await ongletDe(page, 'Tirage').click();
      const affiche = Number((await compte(page).innerText()).match(/· ([\d\s\u00a0\u202f]+) tirages/)![1].replace(/\D/g, ''));
      expect(affiche, nom).toBe(cles * types * (progs * cons - exclus[nom]));
    }
  });

  test('le niveau 2 tire des tétrades avec une aide « notes-cibles » ; le niveau 4 tire des tétrades ou des extensions, sans aide', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDeHarmonie(page);
    await niveau(page, 'Niveau 2 · Base');
    for (const t of await tirerN(page, 6)) { expect(t.accords).toBe('Tétrades'); expect(t.aide).toBe('Notes-cibles seules'); }
    await niveau(page, 'Niveau 4 · Avancé');
    const t4 = await tirerN(page, 10);
    expect(t4.every((t) => ['Tétrades', 'Extensions'].includes(t.accords))).toBe(true);
    expect(t4.every((t) => t.aide === 'Aucune aide')).toBe(true);
  });

  test('« Voir dans Harmonie » ferme le dé et applique la tonalité, la grille et le type d\'accords tirés ; un bandeau « Tirage en cours » apparaît @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDeHarmonie(page);
    await tirer(page).click();
    const t = await lire(page);
    await de(page).getByRole('button', { name: 'Voir dans Harmonie' }).click();
    await expect(de(page)).toBeHidden();
    await expect(harmonie(page)).toBeVisible();
    const racine = t.cle.split('/')[0].replace(/ majeur$/, '');
    await expect(harmonie(page).getByLabel('Tonique', { exact: true })).toHaveValue(String(hauteur(racine)));
    await expect(harmonie(page).locator('.harm-prog-info')).toContainText('majeur');
    await expect(harmonie(page).locator('.harm-size-seg .scales-chip-active')).toHaveText('Triades');
    await expect(harmonie(page).locator('.harm-task')).toContainText('Tirage en cours');
    await expect(harmonie(page).locator('.harm-task')).toContainText(t.consigne);
    await expect(harmonie(page).getByRole('button', { name: 'Revenir à mes réglages' })).toBeVisible();
  });

  test('« Revenir à mes réglages » rend la tonalité, la grille et la taille d\'accords d\'avant le tirage @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await harmonie(page).getByLabel('Tonique', { exact: true }).selectOption('9');
    await choixProgression(harmonie(page)).selectOption('l2-1625');
    await harmonie(page).locator('.harm-dice-btn').click();
    await tirer(page).click();
    await de(page).getByRole('button', { name: 'Voir dans Harmonie' }).click();
    await expect(harmonie(page).locator('.harm-task')).toBeVisible();
    await harmonie(page).getByRole('button', { name: 'Revenir à mes réglages' }).click();
    await expect(harmonie(page).locator('.harm-task')).toBeHidden();
    await expect(harmonie(page).getByLabel('Tonique', { exact: true })).toHaveValue('9');
    await expect(choixProgression(harmonie(page))).toHaveValue('l2-1625');
    await expect(harmonie(page).locator('.harm-size-seg .scales-chip-active')).toHaveText('Tétrades');
  });

  test('« Tonalités possibles » : seulement Do ; le niveau 1 passe à 79 tirages (13 grilles × 7 consignes, moins 12 couples impossibles) et tout tirage est en Do majeur', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDeHarmonie(page);
    await ongletDe(page, 'Réglages').click();
    await rubrique(page, 'Tonalités possibles').click();
    await pop(page).getByRole('button', { name: 'Aucune' }).click();
    await pop(page).getByRole('button', { name: 'C', exact: true }).click();
    await pop(page).getByRole('button', { name: 'OK' }).click();
    await ongletDe(page, 'Tirage').click();
    await expect(compte(page)).toContainText('79 tirages possibles');
    for (const t of await tirerN(page, 5)) expect(t.cle).toBe('C majeur');
  });

  test('l\'historique « Derniers tirages » garde les tirages précédents et « Effacer » le vide', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDeHarmonie(page);
    await tirerN(page, 4);
    const items = de(page).locator('.dice-hist .dice-hist-item');
    await expect(items).toHaveCount(3);
    await de(page).locator('.dice-hist').getByRole('button', { name: 'Effacer' }).click();
    await expect(items).toHaveCount(0);
  });

  test('« Préréglages » : les niveaux et « Gamme harmonisée » sont prêts à l\'emploi ; « Enregistrer le réglage actuel… » crée le sien', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDeHarmonie(page);
    await ongletDe(page, 'Préréglages').click();
    await expect(de(page).locator('.harm-pres .dice-sec-head, .harm-pres .dice-sec-title').first()).toBeVisible();
    for (const n of ['Gamme harmonisée', 'Niveau 1 · Découverte', 'Niveau 2 · Base', 'Niveau 3 · Intermédiaire', 'Niveau 4 · Avancé']) await expect(de(page).locator('.dice-hist-item', { hasText: n })).toBeVisible();
    await expect(de(page)).toContainText('Aucun préréglage');
    await de(page).getByRole('button', { name: /Enregistrer le réglage actuel/ }).click();
    await page.locator('.app-dialog').getByRole('textbox').fill('Mon réglage');
    await page.locator('.app-dialog').getByRole('button', { name: /^(OK|Enregistrer)$/ }).click();
    await expect(de(page).locator('.dice-hist-item', { hasText: 'Mon réglage' })).toBeVisible();
    await expect(de(page)).not.toContainText('Aucun préréglage');
  });

  test('le niveau choisi est gardé après rechargement (trainhub.harmonyPrefs.v1)', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDeHarmonie(page);
    await niveau(page, 'Niveau 3 · Intermédiaire');
    await expect.poll(async () => (await lireCle(page, CLE_HARMONIE)).dice.level).toBe(3);
    await page.reload();
    await ouvrirDeHarmonie(page);
    await expect(de(page).locator('.harm-level-txt')).toContainText('Niveau 3 · Intermédiaire');
    await expect(compte(page)).toContainText('2 556 tirages possibles');
  });
});
