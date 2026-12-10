// MODULE « morceaux » — BI-05 (v289) : dans une longue liste de morceaux, ouvrir ou refermer la fiche d'un morceau NE remonte PAS la page tout en haut (au téléphone elle y remontait).
import { test, expect } from '../support/fixtures';
import { choisirVue, etatMorceaux, ouvrirMorceaux } from './aide-morceaux';

test.describe('Morceaux : le défilement est conservé à l\'ouverture d\'une fiche (BI-05) @morceaux', () => {
  test('en bas d\'une longue liste (vue Tous), ouvrir puis refermer le dernier morceau garde la page et le morceau où ils étaient @critique', async ({ ouvrirAppli }) => {
    const titres = Array.from({ length: 40 }, (_, i) => `Artiste ${String(i + 1).padStart(2, '0')} - Titre ${i}`);
    const page = await ouvrirAppli({ etat: etatMorceaux(titres) });
    await ouvrirMorceaux(page);
    await choisirVue(page, 'Tous');
    const id = await page.evaluate(() => { const l = [...document.querySelectorAll('#folder-container [data-ex-id]')]; return (l[l.length - 1] as HTMLElement).dataset.exId!; });
    const fiche = page.locator(`#folder-container [data-ex-id="${id}"]`);
    const mesure = () => page.evaluate((i) => { const e = document.querySelector(`#folder-container [data-ex-id="${i}"]`) as HTMLElement; return { y: Math.round(window.scrollY), haut: Math.round(e.getBoundingClientRect().top) }; }, id);
    await page.evaluate(() => window.scrollTo(0, 1e6));
    await expect.poll(async () => (await mesure()).y).toBeGreaterThan(300);
    const avant = await mesure();
    await fiche.locator('.exercise-row-spacer').first().click();
    await expect(fiche).not.toHaveClass(/collapsed/);
    const ouvert = await mesure();
    expect(ouvert.y, 'la page n\'est pas remontée en haut').toBeGreaterThanOrEqual(avant.y - 2);
    expect(Math.abs(ouvert.haut - avant.haut), 'le morceau reste à la même place à l\'écran').toBeLessThanOrEqual(3);
    await fiche.locator('.exercise-row-spacer').first().click();
    await expect(fiche).toHaveClass(/collapsed/);
    expect(Math.abs((await mesure()).haut - avant.haut)).toBeLessThanOrEqual(3);
  });
});
