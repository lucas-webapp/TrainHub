// MODULE « outils » — HARMONIE, vue « Progressions » : la bibliothèque de grilles (4 niveaux, 61 grilles), la grille affichée (cases = accords et durées), la transposition, la création, la modification, la copie et la
// suppression de ses propres progressions (rangées dans « Mes progressions », gardées dans `trainhub.harmonyPrefs.v1`). Les accords attendus sont écrits à la main d'après la théorie (chiffrage jazz relatif au majeur).
import { test, expect } from '../support/fixtures';
import { cellules, choixProgression, harmonie, lireCle, lireEtat, ouvrirHarmonie, ouvrirOutils, tailleAccords, vueHarmonie, CLE_HARMONIE } from './aide-outils';
import type { Page } from '@playwright/test';

const symboles = (page: Page) => cellules(harmonie(page)).evaluateAll((l) => l.map((e) => e.querySelector('.harm-cell-sym')!.textContent));
const info = (page: Page) => harmonie(page).locator('.harm-prog-info');
const edit = (page: Page) => harmonie(page).locator('.harm-edit');
const choisir = async (page: Page, id: string, tonique?: number) => {
  if (tonique !== undefined) await harmonie(page).getByLabel('Tonique', { exact: true }).selectOption(String(tonique));
  await choixProgression(harmonie(page)).selectOption(id);
};

/** Pose les accords un à un en vérifiant à chaque fois que la grille l'a pris : sous Firefox (CI, 2 workers) un clic part parfois PENDANT le redessin de la fenêtre d'édition et se perd (accord manquant). Un clic perdu est rejoué ;
 *  on ne reclique jamais tant que la grille n'a pas eu 3 s pour afficher le précédent (pas de doublon). */
async function poserAccords(page: Page, degres: string[]) {
  for (const [i, d] of degres.entries()) {
    await expect(async () => {
      if ((await symboles(page)).length < i + 1) await edit(page).getByRole('button', { name: d, exact: true }).click({ timeout: 2000 });
      await expect.poll(async () => (await symboles(page)).length, { timeout: 3000 }).toBe(i + 1);
    }).toPass({ timeout: 20_000 });
  }
}

test.describe('Outils : harmonie, progressions (bibliothèque) @outils', () => {
  test('au premier affichage : « II - V - I majeur (jazz) » en Do, trois cases Dm7 G7 Cmaj7 sur 4 mesures @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await expect(info(page)).toHaveText('Niveau 2 · Jazz · C majeur · 4/4 · 4 mesures');
    await expect.poll(() => symboles(page)).toEqual(['Dm7', 'G7', 'Cmaj7']);
    await expect(cellules(harmonie(page)).nth(0)).toHaveAttribute('title', 'Dm7 · Ronde · 1 mesure');
    await expect(cellules(harmonie(page)).nth(2)).toHaveAttribute('title', 'Cmaj7 · 2 mesures');
    await expect(cellules(harmonie(page)).nth(0)).toHaveClass(/harm-cell-on/);
  });

  test('la liste des grilles est rangée en quatre niveaux (13, 16, 12 et 20 grilles) @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    const groupes = await choixProgression(harmonie(page)).evaluate((s: any) => [...s.querySelectorAll('optgroup')].map((g: any) => `${g.label}=${g.querySelectorAll('option').length}`));
    expect(groupes).toEqual(['Niveau 1 · Découverte=13', 'Niveau 2 · Base=16', 'Niveau 3 · Intermédiaire=12', 'Niveau 4 · Avancé=20']);
  });

  test('en triades, « I - IV - V - I » : C F G C ; transposée en Mi♭ : E♭ A♭ B♭ E♭ ; en La : A D E A @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await tailleAccords(harmonie(page), 'Triades').click();
    await choisir(page, 'l1-145', 0);
    await expect.poll(() => symboles(page)).toEqual(['C', 'F', 'G', 'C']);
    await expect(info(page)).toHaveText('Niveau 1 · Classique · C majeur · 4/4 · 4 mesures');
    await choisir(page, 'l1-145', 3);
    await expect.poll(() => symboles(page)).toEqual(['E♭', 'A♭', 'B♭', 'E♭']);
    await choisir(page, 'l1-145', 9);
    await expect.poll(() => symboles(page)).toEqual(['A', 'D', 'E', 'A']);
    await expect(info(page)).toContainText('A majeur');
  });

  test('en tétrades, les grilles du jazz et du pop donnent les bons accords dans trois tonalités @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    const cas: Array<[string, number, string[]]> = [
      ['l2-251', 0, ['Dm7', 'G7', 'Cmaj7']], ['l2-251', 3, ['Fm7', 'B♭7', 'E♭maj7']], ['l2-251', 9, ['Bm7', 'E7', 'Amaj7']],
      ['l2-1625', 0, ['Cmaj7', 'Am7', 'Dm7', 'G7']], ['l2-1625', 7, ['Gmaj7', 'Em7', 'Am7', 'D7']],
      ['l1-pop', 0, ['Cmaj7', 'G7', 'Am7', 'Fmaj7']], ['l1-6415', 5, ['Dm7', 'B♭maj7', 'Fmaj7', 'C7']],
      ['l2-canon', 2, ['Dmaj7', 'A7', 'Bm7', 'F♯m7', 'Gmaj7', 'Dmaj7', 'Gmaj7', 'A7']],
    ];
    for (const [id, r, attendu] of cas) {
      await choisir(page, id, r);
      expect(await symboles(page), `${id} / ${r}`).toEqual(attendu);
    }
  });

  test('une grille de mineur : « Im - ♭VII - ♭VI - ♭VII » en La mineur donne Am7 G7 Fmaj7 G7 ; la gamme annoncée est le mineur naturel', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await choisir(page, 'l2-m1767', 9);
    await expect.poll(() => symboles(page)).toEqual(['Am7', 'G7', 'Fmaj7', 'G7']);
    await expect(info(page)).toHaveText('Niveau 2 · Rock · A mineur naturel · 4/4 · 4 mesures');
  });

  test('« Gamme majeure harmonisée » : les sept accords puis retour à la tonique, sur 8 mesures ; blues 12 mesures de durées inégales', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await choisir(page, 'l1-scale');
    await expect.poll(() => symboles(page)).toEqual(['Cmaj7', 'Dm7', 'Em7', 'Fmaj7', 'G7', 'Am7', 'Bm7♭5', 'Cmaj7']);
    await expect(info(page)).toContainText('8 mesures');
    await choisir(page, 'l1-blues');
    await expect(info(page)).toHaveText('Niveau 1 · Blues · C majeur · 4/4 · 12 mesures');
    await expect(cellules(harmonie(page)).nth(0)).toHaveAttribute('title', 'Cmaj7 · 4 mesures');
    await expect(cellules(harmonie(page)).nth(1)).toHaveAttribute('title', 'Fmaj7 · 2 mesures');
  });

  test('cliquer une case la sélectionne : l\'accord s\'affiche (détail, mode, manche) @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await cellules(harmonie(page)).nth(1).click();
    await expect(cellules(harmonie(page)).nth(1)).toHaveClass(/harm-cell-on/);
    await expect(cellules(harmonie(page)).nth(0)).not.toHaveClass(/harm-cell-on/);
    await expect(harmonie(page).locator('.harm-detail')).toContainText('V7 · G7 : G (1) · B (3) · D (5) · F (♭7)');
    await expect(harmonie(page).locator('.harm-detail-facts')).toContainText('Ronde · 1 mesure');
    await cellules(harmonie(page)).nth(2).click();
    await expect(harmonie(page).locator('.harm-detail')).toContainText('Imaj7 · Cmaj7');
    await expect(harmonie(page).locator('.harm-detail-facts')).toContainText('2 mesures');
  });

  test('changer de tonique transpose la grille choisie sans en changer ; la progression choisie est gardée après rechargement', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await choisir(page, 'l3-andalouse', 9);
    await expect.poll(async () => (await lireCle(page, CLE_HARMONIE)).progId).toBe('l3-andalouse');
    const avant = await symboles(page);
    await page.reload();
    await ouvrirHarmonie(page, 'Progressions');
    await expect(choixProgression(harmonie(page))).toHaveValue('l3-andalouse');
    await expect(harmonie(page).getByLabel('Tonique', { exact: true })).toHaveValue('9');
    await expect.poll(() => symboles(page)).toEqual(avant);
  });

  test('on peut passer de « Progressions » à « Degrés » et revenir sans perdre sa grille', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await choisir(page, 'l1-rock', 2);
    const avant = await symboles(page);
    await vueHarmonie(page, 'Degrés').click();
    await expect(harmonie(page).locator('.harm-degrees')).toBeVisible();
    await expect(cellules(harmonie(page)).first()).toBeHidden();
    await vueHarmonie(page, 'Progressions').click();
    await expect.poll(() => symboles(page)).toEqual(avant);
  });
});

test.describe('Outils : harmonie, mes progressions @outils', () => {
  async function creer(page: Page, nom: string, degres: string[]) {
    await harmonie(page).getByRole('button', { name: 'Nouvelle', exact: true }).click();
    await edit(page).getByLabel('Nom de la progression').fill(nom);
    await poserAccords(page, degres);
    await edit(page).getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await expect(edit(page)).toBeHidden();
  }

  test('créer une progression : nom, quatre accords, 4/4 ; elle se range dans « Mes progressions » et devient la grille affichée @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await harmonie(page).getByRole('button', { name: 'Nouvelle', exact: true }).click();
    await expect(edit(page)).toBeVisible();
    await expect(edit(page).getByLabel('Nom de la progression')).toHaveValue('Ma progression');
    await expect(info(page)).toHaveText('Création · C majeur · 4/4 · 0 mesure');
    await edit(page).getByLabel('Nom de la progression').fill('Ma grille test');
    await poserAccords(page, ['Imaj7', 'IVmaj7', 'V7', 'Imaj7']);
    await expect.poll(() => symboles(page)).toEqual(['Cmaj7', 'Fmaj7', 'G7', 'Cmaj7']);
    await expect(edit(page)).toContainText('4 mesures en 4/4');
    await edit(page).getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await expect(edit(page)).toBeHidden();
    await expect(choixProgression(harmonie(page)).locator('option:checked')).toHaveText('Ma grille test');
    await expect(choixProgression(harmonie(page)).locator('optgroup').last()).toHaveAttribute('label', 'Mes progressions');
    await expect(info(page)).toHaveText('Perso · C majeur · 4/4 · 4 mesures');
    await expect.poll(() => symboles(page)).toEqual(['Cmaj7', 'Fmaj7', 'G7', 'Cmaj7']);
  });

  test('une progression créée est gardée après rechargement, et se transpose comme les autres @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await creer(page, 'Ma grille test', ['Imaj7', 'IVmaj7', 'V7', 'Imaj7']);
    // les progressions perso voyagent avec les données du compte : elles sont dans l'état (`settings.harmProgs`), pas dans les réglages de l'appareil
    await expect.poll(async () => JSON.stringify((await lireEtat(page)).settings?.harmProgs ?? null).includes('Ma grille test')).toBe(true);
    await page.reload();
    await ouvrirHarmonie(page, 'Progressions');
    await expect(choixProgression(harmonie(page)).locator('option:checked')).toHaveText('Ma grille test');
    await harmonie(page).getByLabel('Tonique', { exact: true }).selectOption('7');
    await expect.poll(() => symboles(page)).toEqual(['Gmaj7', 'Cmaj7', 'D7', 'Gmaj7']);
  });

  test('« Annuler » abandonne la création : rien n\'est ajouté à la liste', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await harmonie(page).getByRole('button', { name: 'Nouvelle', exact: true }).click();
    await edit(page).getByRole('button', { name: 'Imaj7', exact: true }).click();
    // Une fois sur ≈ 2 000 (Chromium, série complète) le clic est parti pendant le redessin de la fenêtre d'édition et n'a rien fermé : on le rejoue tant que l'éditeur est là (cliquer « Annuler » deux fois ne change rien).
    await expect(async () => {
      if (await edit(page).isVisible()) await edit(page).getByRole('button', { name: 'Annuler', exact: true }).click({ timeout: 2000 });
      await expect(edit(page)).toBeHidden({ timeout: 2000 });
    }).toPass({ timeout: 15_000 });
    await expect(choixProgression(harmonie(page)).locator('optgroup')).toHaveCount(4);
    await expect(choixProgression(harmonie(page)).locator('option:checked')).toHaveText('II - V - I majeur (jazz)');
  });

  test('on choisit la gamme et la mesure : en La mineur harmonique 3/4, les degrés proposés sont ceux de la gamme', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await harmonie(page).getByLabel('Tonique', { exact: true }).selectOption('9');
    await harmonie(page).getByRole('button', { name: 'Nouvelle', exact: true }).click();
    await edit(page).getByLabel('Gamme de la progression').selectOption('harmonicMinor');
    await edit(page).getByRole('button', { name: '3/4', exact: true }).click();
    await expect(edit(page).locator('.harm-palette .scales-chip')).toHaveText(['Im(maj7)', 'IIm7♭5', '♭IIImaj7♯5', 'IVm7', 'V7', '♭VImaj7', 'VIIdim7', 'Autre accord…']);
    await edit(page).getByRole('button', { name: 'V7', exact: true }).click();
    await edit(page).getByRole('button', { name: 'Im(maj7)', exact: true }).click();
    await expect.poll(() => symboles(page)).toEqual(['E7', 'Am(maj7)']);
    await expect(edit(page)).toContainText('2 mesures en 3/4');
  });

  test('la durée d\'une case se règle (Ronde, 2 mesures…), on la déplace avec ◀ ▶ et on la retire @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await harmonie(page).getByRole('button', { name: 'Copier pour modifier' }).click();
    await expect(edit(page).getByLabel('Nom de la progression')).toHaveValue('II - V - I majeur (copie)');
    await cellules(harmonie(page)).nth(1).click();
    await expect(edit(page)).toContainText('Accord 2 · V7');
    await edit(page).getByLabel('Durée de l\'accord').selectOption({ label: '2 mesures' });
    await expect(edit(page)).toContainText('5 mesures en 4/4');
    await expect(cellules(harmonie(page)).nth(1)).toHaveAttribute('title', 'G7 · 2 mesures');
    await edit(page).getByRole('button', { name: '◀', exact: true }).click();
    await expect.poll(() => symboles(page)).toEqual(['G7', 'Dm7', 'Cmaj7']);
    await edit(page).getByRole('button', { name: 'Retirer' }).click();
    await expect.poll(() => symboles(page)).toEqual(['Dm7', 'Cmaj7']);
    await expect(edit(page)).toContainText('3 mesures en 4/4');
    await edit(page).getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await expect(info(page)).toHaveText('Niveau 2 · Perso · C majeur · 4/4 · 3 mesures');   // la copie garde le niveau de la grille d'origine
    await expect.poll(() => symboles(page)).toEqual(['Dm7', 'Cmaj7']);
  });

  test('« Autre accord… » ajoute un accord hors gamme écrit en chiffrage jazz : ♭VII7 en Do donne B♭7', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await harmonie(page).getByRole('button', { name: 'Nouvelle', exact: true }).click();
    await edit(page).getByRole('button', { name: 'Imaj7', exact: true }).click();
    await edit(page).getByRole('button', { name: 'Autre accord…' }).click();
    const d = page.locator('.app-dialog');
    await expect(d).toContainText('Accord hors gamme');
    await d.getByRole('textbox').fill('bVII7');
    await d.getByRole('button', { name: 'Ajouter', exact: true }).click();
    await expect(d).toBeHidden();
    await expect.poll(() => symboles(page)).toEqual(['Cmaj7', 'B♭7']);
  });

  test('« Modifier » rouvre une de ses progressions : on change son nom et on retrouve ses accords @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await creer(page, 'Avant', ['Imaj7', 'V7']);
    await harmonie(page).getByRole('button', { name: 'Modifier', exact: true }).click();
    await expect(edit(page).getByLabel('Nom de la progression')).toHaveValue('Avant');
    await edit(page).getByLabel('Nom de la progression').fill('Après');
    await edit(page).getByRole('button', { name: 'IVmaj7', exact: true }).click();
    await edit(page).getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await expect(choixProgression(harmonie(page)).locator('option:checked')).toHaveText('Après');
    await expect.poll(() => symboles(page)).toEqual(['Cmaj7', 'Fmaj7', 'G7']);   // un accord ajouté s'insère APRÈS la case sélectionnée (ici la première)
    await expect(choixProgression(harmonie(page)).locator('option', { hasText: 'Avant' })).toHaveCount(0);
  });

  test('« Supprimer » demande confirmation, puis retire la progression ; « Annuler » la garde @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await creer(page, 'Ma grille test', ['Imaj7', 'IVmaj7']);
    await harmonie(page).getByRole('button', { name: 'Supprimer', exact: true }).click();
    const d = page.locator('.app-dialog');
    await expect(d).toContainText('Supprimer « Ma grille test » ?');
    await expect(d).toContainText('La progression disparaît de « Mes progressions »');
    await d.getByRole('button', { name: 'Annuler', exact: true }).click();
    await expect(choixProgression(harmonie(page)).locator('option', { hasText: 'Ma grille test' })).toHaveCount(1);
    await harmonie(page).getByRole('button', { name: 'Supprimer', exact: true }).click();
    await page.locator('.app-dialog').getByRole('button', { name: 'Supprimer', exact: true }).click();
    await expect(choixProgression(harmonie(page)).locator('option', { hasText: 'Ma grille test' })).toHaveCount(0);
    await expect(choixProgression(harmonie(page)).locator('optgroup')).toHaveCount(4);
  });

  test('les grilles de la bibliothèque ne se modifient ni ne se suppriment : le bouton propose une COPIE dans « Mes progressions »', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await expect(harmonie(page).getByRole('button', { name: 'Modifier', exact: true })).toHaveCount(0);
    await expect(harmonie(page).getByRole('button', { name: 'Supprimer', exact: true })).toHaveCount(0);
    const bouton = harmonie(page).getByRole('button', { name: 'Copier pour modifier' });
    await expect(bouton).toHaveAttribute('title', /Les grilles de la bibliothèque ne changent pas/);
  });
});
