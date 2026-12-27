// MODULE « outils » — DÉ D'HARMONIE (bouton « Dé » de l'outil Harmonie) : tire une tonalité, une progression, un type d'accords, une consigne à jouer et une aide, SANS REMISE par dimension, selon un NIVEAU
// (1 Découverte à 4 Avancé) ou un préréglage ; « Voir dans Harmonie » applique le tirage à l'outil ; « Revenir à mes réglages » le défait. Observé le 04/12/2026 ; deux onglets, Tirage / Choix
// (ce nombre n'est plus affiché depuis la v308 : le Tirage montre à la place ce qui reste du tour). Une consigne propre aux gammes harmonisées n'est tirée qu'avec une grille qui parcourt les degrés (v307).
import { test, expect } from '../support/fixtures';
import { caseDe, choixProgression, de, groupeDe, harmonie, hauteur, interrupteurDe, lireCle, ongletChoix, ongletDe, ouvrirChoix, ouvrirHarmonie, ouvrirOutils, prereglageDe, resumeChoix, tirer, CLE_HARMONIE } from './aide-outils';
import type { Page } from '@playwright/test';

async function ouvrirDeHarmonie(page: Page) { await ouvrirHarmonie(page); await harmonie(page).locator('.harm-dice-btn').click(); await expect(de(page)).toBeVisible(); }
async function niveau(page: Page, nom: string) { await ongletDe(page, 'Choix').click(); await prereglageDe(page, nom).click(); await ongletDe(page, 'Tirage').click(); }
type Tirage = { cle: string; prog: string; accords: string; consigne: string; aide: string };
async function lire(page: Page): Promise<Tirage> {
  const v = (c: string) => de(page).locator(`.dice-card-${c} .dice-card-val`).innerText().then((t) => t.trim());
  return { cle: await v('key'), prog: await v('prog'), accords: await v('chord'), consigne: await v('cons'), aide: (await de(page).locator('.dice-aid').innerText()).replace('Aide : ', '').trim() };
}
async function tirerN(page: Page, n: number): Promise<Tirage[]> { const r: Tirage[] = []; for (let i = 0; i < n; i++) { await tirer(page).click(); await expect(de(page).locator('.dice-card-key')).toBeVisible(); r.push(await lire(page)); } return r; }
/** Les noms de progression d'un niveau, tels que la liste de l'outil les écrit, sans le genre entre parenthèses. */
const nomsDuNiveau = (page: Page, rang: number) => choixProgression(harmonie(page)).locator('optgroup').nth(rang).locator('option').evaluateAll((l) => l.map((o) => o.textContent!.trim()));

test.describe('Outils : dé d\'harmonie @outils', () => {
  test('le bouton « Dé » ouvre « Dé d\'harmonie » : niveau 1 par défaut, aucun tirage, ce que le dé va tirer @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDeHarmonie(page);
    await expect(de(page).locator('.dice-title')).toHaveText('Dé d\'harmonie');
    await expect(de(page).locator('.dice-views').getByRole('tab')).toHaveText(['Tirage', 'Choix']);
    await expect(resumeChoix(page)).toContainText('Niveau 1 · Découverte');
    await expect(resumeChoix(page)).toContainText('12 tonalités · 13 progressions · triades · 7 consignes');
    await expect(de(page).locator('.dice-empty-title')).toHaveText('Pas encore de tirage');
    await expect(de(page).locator('.dice-empty-list li')).toHaveText(['une tonalité', 'une progression d\'accords', 'un type d\'accords', 'une consigne à jouer']);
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
      expect(t.aide).toBe('diagramme complet');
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

  test('les quatre niveaux et « Gamme harmonisée » : ce que chacun tire, le type d\'accords et l\'aide @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDeHarmonie(page);
    const attendu: Array<[string, string, string, string]> = [
      ['Niveau 1 · Découverte', '12 tonalités · 13 progressions · triades · 7 consignes', 'triades', 'complète'],
      ['Niveau 2 · Base', '12 tonalités · 16 progressions · tétrades · 15 consignes', 'tétrades', 'cibles'],
      ['Niveau 3 · Intermédiaire', '12 tonalités · 12 progressions · tétrades · 20 consignes', 'tétrades', 'masquée'],
      ['Niveau 4 · Avancé', '12 tonalités · 20 progressions · 2 types d\'accords · 24 consignes', '2 choix', 'aucune'],
      ['Gamme harmonisée', '12 tonalités · 10 progressions · 2 types d\'accords · 10 consignes', '2 choix', 'complète'],
    ];
    for (const [nom, contenu, accords, aide] of attendu) {
      await niveau(page, nom);
      await expect(resumeChoix(page)).toContainText(nom);
      await expect(resumeChoix(page)).toContainText(contenu);
      await ongletDe(page, 'Choix').click();
      await expect(prereglageDe(page, nom)).toHaveAttribute('aria-pressed', 'true');
      await expect(ongletChoix(page, 'Accords')).toContainText(accords);
      await expect(ongletChoix(page, 'Aide')).toContainText(aide);
    }
  });

  test('le niveau 2 tire des tétrades avec une aide « notes-cibles » ; le niveau 4 tire des tétrades ou des extensions, sans aide', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDeHarmonie(page);
    await niveau(page, 'Niveau 2 · Base');
    for (const t of await tirerN(page, 6)) { expect(t.accords).toBe('Tétrades'); expect(t.aide).toBe('notes-cibles seules'); }
    await niveau(page, 'Niveau 4 · Avancé');
    const t4 = await tirerN(page, 10);
    expect(t4.every((t) => ['Tétrades', 'Extensions'].includes(t.accords))).toBe(true);
    expect(t4.every((t) => t.aide === 'aucune aide')).toBe(true);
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

  test('« Tonalité » : seulement Do ; on reste au niveau 1 et tout tirage est en Do majeur', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDeHarmonie(page);
    await ouvrirChoix(page, 'Tonalité');
    await de(page).getByRole('button', { name: 'Aucune', exact: true }).click();
    await caseDe(page, 'C').click();
    await expect(prereglageDe(page, 'Niveau 1 · Découverte')).toHaveAttribute('aria-pressed', 'true');
    await expect(de(page).locator('.dp-state')).not.toContainText('modifié');   // les tonalités sont libres : elles ne changent pas le niveau
    for (const t of await tirerN(page, 5)) expect(t.cle).toBe('C majeur');
  });

  test('changer d\'instrument garde le niveau et donne ses consignes ; retoucher les progressions le dit « modifié », « Revenir » l\'annule @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDeHarmonie(page);
    await ouvrirChoix(page, 'Consigne');
    const etat = de(page).locator('.dp-state');
    await de(page).getByRole('button', { name: 'Piano', exact: true }).click();
    await expect(de(page).getByRole('button', { name: 'Piano', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(etat).not.toContainText('modifié');
    await expect.poll(async () => (await lireCle(page, CLE_HARMONIE)).dice).toMatchObject({ level: 1, inst: 'piano' });
    await ongletChoix(page, 'Progression').click();
    await groupeDe(page, 'Niveau 2 · Base').click();
    await expect(ongletChoix(page, 'Progression')).toContainText('29 choix');
    await expect(etat).toContainText('« Niveau 1 · Découverte », modifié');
    await etat.getByRole('button', { name: 'Revenir' }).click();
    await expect(ongletChoix(page, 'Progression')).toContainText('13 choix');
    await expect(etat).not.toContainText('modifié');
  });

  test('« Consigne » éteinte : le dé n\'en tire plus', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDeHarmonie(page);
    await ouvrirChoix(page, 'Consigne');
    await interrupteurDe(page).click();
    await expect(ongletChoix(page, 'Consigne')).toContainText('non tiré');
    await tirer(page).click();
    await expect(de(page).locator('.dice-card-prog')).toBeVisible();
    await expect(de(page).locator('.dice-card-cons')).toHaveCount(0);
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

  test('enregistrer ses choix : la pastille apparaît, se recharge et se supprime depuis « ⋯ »', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDeHarmonie(page);
    await ouvrirChoix(page, 'Aide');
    await caseDe(page, 'Aucune aide').click();
    await de(page).locator('.dp-state').getByRole('button', { name: 'Enregistrer…' }).click();
    const dialogue = page.locator('.app-dialog');
    await dialogue.getByRole('textbox').fill('Sans filet');
    await dialogue.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await expect(prereglageDe(page, 'Sans filet')).toHaveAttribute('aria-pressed', 'true');
    await prereglageDe(page, 'Niveau 2 · Base').click();
    await expect(ongletChoix(page, 'Aide')).toContainText('cibles');
    await prereglageDe(page, 'Sans filet').click();
    await expect(ongletChoix(page, 'Aide')).toContainText('aucune');
    await expect(de(page).locator('.dp-state')).not.toContainText('modifié');
    await de(page).getByRole('button', { name: 'Actions sur les préréglages' }).click();
    await page.getByRole('menu').getByText('Supprimer « Sans filet »', { exact: true }).click();
    await expect(prereglageDe(page, 'Sans filet')).toHaveCount(0);
  });

  test('le niveau choisi est gardé après rechargement (trainhub.harmonyPrefs.v1)', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDeHarmonie(page);
    await niveau(page, 'Niveau 3 · Intermédiaire');
    await expect.poll(async () => (await lireCle(page, CLE_HARMONIE)).dice.level).toBe(3);
    await page.reload();
    await ouvrirDeHarmonie(page);
    await expect(resumeChoix(page)).toContainText('Niveau 3 · Intermédiaire');
    await expect(resumeChoix(page)).toContainText('12 progressions');
  });
});
