// MODULE « outils » — OUVRIR, FERMER, RETROUVER SES RÉGLAGES. Observé en boîte noire (04/12/2026) : chaque outil est une fenêtre flottante posée sur un voile ; un clic à côté, Échap ou « Fermer » (✕ pour
// l'Harmonie) la ferme ; un seul outil à la fois ; les choix (instrument, tonique, gamme, Notes / Intervalles, 12 / 24 cases) sont gardés sur l'appareil (`trainhub.scalesPrefs.v1`) et ressortent après rechargement.
import { test, expect } from '../support/fixtures';
import { aides, auTelephone, boutonGamme, boutonMenuOutils, choixInstrument, choixTonique, gammes, harmonie, lireCle, lireResume, ouvrirOutil, ouvrirOutils, panneau, regler, CLE_GAMMES, CLE_HARMONIE, type Outil } from './aide-outils';

const OUTILS: Array<[Outil, string]> = [['gammes', 'Gammes & arpèges'], ['harmonie', 'Harmonie'], ['aides', 'Cercle des quintes']];

test.describe('Outils : ouvrir et fermer @outils', () => {
  for (const [outil, titre] of OUTILS) {
    test(`« ${titre} » s'ouvre depuis la barre (ou le menu « Outils de musique » au téléphone), avec son titre @critique`, async ({ ouvrirAppli }) => {
      const page = await ouvrirOutils(ouvrirAppli);
      await expect(panneau(page, outil)).toBeHidden();
      await ouvrirOutil(page, outil);
      await expect(panneau(page, outil).getByText(titre, { exact: true })).toBeVisible();
    });

    test(`« ${titre} » se ferme par Échap, et se rouvre ensuite à l'identique`, async ({ ouvrirAppli }) => {
      const page = await ouvrirOutils(ouvrirAppli);
      await ouvrirOutil(page, outil);
      await page.keyboard.press('Escape');
      await expect(panneau(page, outil)).toBeHidden();
      await ouvrirOutil(page, outil);
      await expect(panneau(page, outil)).toBeVisible();
    });
  }

  test('la croix « ✕ » ferme les Gammes, les Aides et l\'Harmonie @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    await gammes(page).getByRole('button', { name: 'Fermer', exact: true }).click();
    await expect(gammes(page)).toBeHidden();
    await ouvrirOutil(page, 'aides');
    await aides(page).getByRole('button', { name: 'Fermer', exact: true }).click();
    await expect(aides(page)).toBeHidden();
    await ouvrirOutil(page, 'harmonie');
    await harmonie(page).getByRole('button', { name: 'Fermer l\'outil Harmonie' }).click();
    await expect(harmonie(page)).toBeHidden();
  });

  test('un clic à côté de la fenêtre la ferme (le voile) @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    const b = (await gammes(page).boundingBox())!;
    await page.mouse.click(b.x + b.width + 40, b.y + 40);
    await expect(gammes(page)).toBeHidden();
  });

  test('un clic DANS la fenêtre ne la ferme pas (changer de tonique, ouvrir la liste)', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    await choixTonique(gammes(page)).selectOption('4');
    await boutonGamme(gammes(page)).click();
    await expect(page.locator('.scales-picker')).toBeVisible();
    await expect(gammes(page)).toBeVisible();
  });

  test('un seul outil à la fois : tant qu\'une fenêtre est ouverte, le voile couvre les boutons de la barre @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    const b = (await boutonMenuOutils(page).boundingBox())!;
    const dessus = await page.evaluate(([x, y]) => (document.elementFromPoint(x, y) as HTMLElement).className, [b.x + 5, b.y + 5]);
    expect(dessus).toContain('ctx-backdrop');
    await page.keyboard.press('Escape');
    await ouvrirOutil(page, 'harmonie');
    await expect(gammes(page)).toBeHidden();
  });

  test('la fenêtre se déplace en tirant son titre @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    const avant = (await gammes(page).boundingBox())!;
    const titre = (await gammes(page).locator('.panel-drag-by-title').boundingBox())!;
    await page.mouse.move(titre.x + 20, titre.y + titre.height / 2);
    await page.mouse.down();
    await page.mouse.move(titre.x + 120, titre.y + 90, { steps: 6 });
    await page.mouse.up();
    const apres = (await gammes(page).boundingBox())!;
    expect(Math.round(apres.x - avant.x)).toBe(100);
    expect(Math.round(apres.y - avant.y)).toBe(Math.round(90 - titre.height / 2));
    await expect(gammes(page)).toBeVisible();
  });

  test('au téléphone le menu « Outils de musique » propose les cinq outils et la fenêtre prend tout l\'écran @mobile @critique', async ({ page, ouvrirAppli }) => {
    expect(auTelephone(page)).toBe(true);
    await ouvrirOutils(ouvrirAppli);
    await page.getByRole('button', { name: /^Outils de musique/ }).click();
    await expect(page.getByRole('menuitem')).toHaveText(['Gammes et arpèges', 'Harmonie', 'Aides (cercle des quintes…)', 'Enregistreur', 'Lecteur audio']);
    await page.getByRole('menuitem', { name: 'Gammes et arpèges', exact: true }).click();
    const v = page.viewportSize()!, b = (await gammes(page).boundingBox())!;
    expect([Math.round(b.x), Math.round(b.y), Math.round(b.width)]).toEqual([0, 0, v.width]);
  });
});

test.describe('Outils : réglages gardés sur l\'appareil @outils', () => {
  test('les choix des Gammes (guitare, G, Dorien, Notes, 24 cases) sont enregistrés puis retrouvés après rechargement @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    await regler(page, { instrument: 'guitar', tonique: 7, gamme: 'Dorien', mode: 'Notes', cases: '24' });
    await expect.poll(async () => { const p = await lireCle(page, CLE_GAMMES); return p && [p.instrument, p.root, p.type, p.labelMode, p.frets].join(','); }).toBe('guitar,7,dorian,notes,24');
    await page.reload();
    await ouvrirOutil(page, 'gammes');
    await expect(choixInstrument(gammes(page))).toHaveValue('guitar');
    await expect(choixTonique(gammes(page))).toHaveValue('7');
    expect(await lireResume(page)).toEqual({ type: 'Gamme · 7 notes', titre: 'G Dorien', notes: ['G', 'A', 'B♭', 'C', 'D', 'E', 'F'] });
    await expect(gammes(page).getByRole('button', { name: 'Notes', exact: true })).toHaveClass(/scales-chip-active/);
    await expect(gammes(page).getByRole('button', { name: '24', exact: true })).toHaveClass(/scales-chip-active/);
  });

  test('les réglages posés d\'avance sont lus à l\'ouverture (Mi mineur naturel sur la basse 5 cordes)', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli, { [CLE_GAMMES]: { root: 4, type: 'aeolian', showAll: false, instrument: 'bass5', labelMode: 'intervals', frets: 12 } });
    await ouvrirOutil(page, 'gammes');
    await expect(choixInstrument(gammes(page))).toHaveValue('bass5');
    expect((await lireResume(page)).titre).toBe('E Mineur naturel');
  });

  test('l\'Harmonie garde sa tonique, sa gamme et sa taille d\'accords après rechargement', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'harmonie');
    await harmonie(page).getByLabel('Tonique', { exact: true }).selectOption('2');
    await harmonie(page).getByLabel('Gamme à harmoniser', { exact: true }).selectOption('dorian');
    await harmonie(page).locator('.harm-size-seg').getByRole('button', { name: 'Triades', exact: true }).click();
    await expect.poll(async () => { const p = await lireCle(page, CLE_HARMONIE); return p && [p.root, p.type, p.size].join(','); }).toBe('2,dorian,triad');
    await page.reload();
    await ouvrirOutil(page, 'harmonie');
    await expect(harmonie(page).getByLabel('Tonique', { exact: true })).toHaveValue('2');
    await expect(harmonie(page).getByLabel('Gamme à harmoniser', { exact: true })).toHaveValue('dorian');
    await expect(harmonie(page).locator('.harm-scale-line strong')).toHaveText('D Dorien');
  });
});
