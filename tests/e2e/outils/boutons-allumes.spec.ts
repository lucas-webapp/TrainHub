// MODULE « outils » — BOUTONS ALLUMÉS de la barre du haut (v301) : une seule couleur « allumé », le vert de l'appli, pour l'écran Session, l'entraînement libre en cours, le lecteur audio, l'enregistreur
// et les fenêtres d'outils ; le bouton s'éteint quand la fenêtre se ferme, quel que soit le moyen. Au téléphone les outils sont dans un menu : c'est le bouton du menu (« Outils de musique », « ⋯ ») qui s'allume.
import type { Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import { auTelephone, bibliothequeType } from '../bibliotheque/aide-bibliotheque';

/** Le bouton est-il peint en « allumé » ? Fond et contour comparés à la couleur `--accent` de la page. */
const peinture = (page: Page, id: string) => page.locator(id).evaluate((b) => {
  const pixel = (c: string) => { const cv = document.createElement('canvas'); cv.width = cv.height = 1; const x = cv.getContext('2d')!; x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data]; };
  const s = getComputedStyle(b), sonde = document.createElement('i'); sonde.style.color = 'var(--accent)'; document.body.appendChild(sonde);
  const accent = pixel(getComputedStyle(sonde).color); sonde.remove();
  const proche = (a: number[], z: number[]) => [0, 1, 2].every((i) => Math.abs(a[i] - z[i]) <= 8);
  const fond = pixel(s.backgroundColor);
  return { contour: proche(pixel(s.borderTopColor), accent), icone: proche(pixel(s.color), accent), fond: proche(fond, accent) && fond[3] >= 0.15 * 255 };
});
const ALLUME = { contour: true, icone: true, fond: true };
const allume = async (page: Page, id: string) => { await expect.poll(() => peinture(page, id), { message: `${id} allumé en vert` }).toEqual(ALLUME); };
const eteint = async (page: Page, id: string) => { await expect.poll(async () => (await peinture(page, id)).fond, { message: `${id} éteint` }).toBe(false); };

test.describe('Boutons allumés de la barre du haut @outils', () => {
  test('chaque fenêtre d\'outil allume son bouton, et la fermer (Échap) l\'éteint @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ etat: bibliothequeType() });
    const parMenu = (nom: string) => async () => { await page.getByRole('button', { name: 'Outils de musique' }).click(); await page.getByRole('menuitem', { name: nom }).click(); };
    const direct = (id: string) => () => page.locator(id).click();
    for (const [id, ouvrir] of [['#metronome-btn', direct('#metronome-btn')], ['#theory-btn', parMenu('Aides')], ['#theory-btn', parMenu('Gammes')], ['#theory-btn', parMenu('Harmonie')], ['#tuner-btn', direct('#tuner-btn')], ['#theory-btn', parMenu('Enregistreur')],
      ['#trash-btn', direct('#trash-btn')], ['#settings-btn', direct('#settings-btn')]] as const) {
      await eteint(page, id);
      await ouvrir();
      await allume(page, id);
      const flottant = page.getByRole('button', { name: 'Fermer l\'enregistreur' });   // fenêtre flottante : Échap ne la ferme pas
      if (await flottant.isVisible()) await flottant.click(); else await page.keyboard.press('Escape');
      await expect(page.locator('.backups-panel')).toHaveCount(0);
      await page.mouse.move(700, 500);
      await eteint(page, id);
    }
  });

  test('Session, Libre et « Outils » (lecteur audio ouvert) ont le même vert, dans les deux thèmes ; le chrono libre garde son violet @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ etat: bibliothequeType() });
    await page.locator('#free-btn').click();
    await page.getByRole('button', { name: 'Outils de musique' }).click();
    await page.getByRole('menuitem', { name: 'Lecteur audio' }).click();
    await page.locator('#guided-session-btn').click();
    await page.mouse.move(700, 500);
    for (const theme of ['dark', 'light']) {
      await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
      for (const id of ['#free-btn', '#theory-btn', '#guided-session-btn']) await allume(page, id);
    }
    await expect(page.locator('#free-bar')).toBeVisible();
    await page.locator('#guided-session-btn').click();
    await page.mouse.move(700, 500);
    await eteint(page, '#guided-session-btn');
  });

  test('métronome épinglé : son bouton reste allumé tant que le volet est là, et s\'éteint quand on le ferme @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ etat: bibliothequeType() });
    await page.locator('#guided-session-btn').click();   // en session, le métronome s'ouvre épinglé d'office
    await page.locator('#metronome-btn').click();
    await expect(page.locator('#metro-dock .metronome-panel')).toBeVisible();
    await page.locator('#guided-session-btn').click();
    await page.mouse.move(400, 700);
    await allume(page, '#metronome-btn');
    await page.locator('#metronome-btn').click();
    await expect(page.locator('.metronome-panel')).toHaveCount(0);
    await page.mouse.move(400, 700);
    await eteint(page, '#metronome-btn');
  });

  test('au téléphone, le bouton du menu qui contient l\'outil porte le repère @mobile', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ etat: bibliothequeType() });
    expect(auTelephone(page)).toBe(true);
    await page.getByRole('button', { name: 'Outils de musique' }).click();
    await page.getByRole('menuitem', { name: 'Harmonie' }).click();
    await expect(page.locator('.harmony-panel')).toBeVisible();
    await allume(page, '#theory-btn');
    await page.locator('.harmony-panel').getByRole('button', { name: /^Fermer/ }).first().click();
    await expect(page.locator('.harmony-panel')).toHaveCount(0);
    await expect(page.locator('#theory-btn')).not.toHaveClass(/active/);
  });
});
