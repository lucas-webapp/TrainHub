// MODULE « morceaux » — v290 : les morceaux OUVERTS (dépliés) sont mis en valeur (barre d'accent + fond) et « N ouverts · Tout replier » les replie tous dans la liste affichée.
import type { Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import { choisirVue, deplier, etatMorceaux, ligneDepart, ouvrirMorceaux } from './aide-morceaux';

const titres = Array.from({ length: 25 }, (_, i) => `Artiste ${String(i + 1).padStart(2, '0')} - Titre ${i + 1}`);
const barre = (page: Page) => page.locator('#folder-container .ex-collapse-all');
const ouverts = (page: Page) => page.locator('#folder-container .exercise:not(.collapsed)');

test.describe('Morceaux : morceaux ouverts mis en valeur, « Tout replier » (v290) @morceaux', () => {
  test('un morceau ouvert porte le repère (barre d\'accent + fond), pas un morceau replié ; « 1 ouvert · Tout replier » apparaît puis disparaît @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ etat: etatMorceaux(titres) });
    await ouvrirMorceaux(page);
    await choisirVue(page, 'Tous');
    await expect(barre(page)).toHaveCount(0);
    const style = (t: string) => ligneDepart(page, t).evaluate((el) => { const cs = getComputedStyle(el); return { barre: /linear-gradient/.test(cs.backgroundImage) && cs.backgroundSize.startsWith('4px'), fond: cs.backgroundColor, x: Math.round(el.getBoundingClientRect().left), w: Math.round(el.getBoundingClientRect().width) }; });
    const avant = await style('Artiste 03 - Titre 3');
    expect(avant.barre).toBe(false);
    await deplier(page, 'Artiste 03 - Titre 3');
    const apres = await style('Artiste 03 - Titre 3');
    expect(apres.barre).toBe(true);
    expect(apres.fond).not.toBe(avant.fond);
    expect([apres.x, apres.w], 'aucun décalage latéral').toEqual([avant.x, avant.w]);
    await expect(barre(page)).toHaveText('1 ouvert · Tout replier');
    await expect(barre(page)).toHaveAttribute('aria-label', 'Tout replier : 1 morceau ouvert');
    await barre(page).click();
    await expect(barre(page)).toHaveCount(0);
    await expect(ouverts(page)).toHaveCount(0);
    expect((await style('Artiste 03 - Titre 3')).barre).toBe(false);
  });

  test('plusieurs morceaux ouverts (vue Artistes en liste) : compteur exact, Tout replier les replie tous sans déplacer la page @critique', async ({ ouvrirAppli }) => {
    const e: any = etatMorceaux(titres);
    const ch = e.instruments[0].categories.find((c: any) => c.kind === 'songs');
    [3, 9, 20].forEach((i) => { ch.exercises[i].collapsed = false; });
    const page = await ouvrirAppli({ etat: e });
    await ouvrirMorceaux(page);   // vue Artistes, une liste
    await expect(ouverts(page)).toHaveCount(3);
    await expect(barre(page)).toHaveText('3 ouverts · Tout replier');
    await expect(barre(page)).toHaveAttribute('aria-label', 'Tout replier : 3 morceaux ouverts');
    const cible = await page.evaluate(() => Math.max(0, Math.round((document.querySelector('.ex-collapse-all') as HTMLElement).getBoundingClientRect().top + window.scrollY - 120)));
    await page.evaluate((y) => window.scrollTo(0, y), cible);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(cible);
    const haut = () => page.evaluate(() => (document.querySelector('#folder-container .exercise') as HTMLElement).getBoundingClientRect().top);
    const avantHaut = await haut();
    await barre(page).click();
    await expect(ouverts(page)).toHaveCount(0);
    await expect(barre(page)).toHaveCount(0);
    expect(await page.evaluate(() => window.scrollY), 'la page ne remonte pas en haut').toBeGreaterThan(0);
    expect(Math.abs((await haut()) - avantHaut), 'la liste reste à la même place à l\'écran (la barre disparaît, la page se décale d\'autant)').toBeLessThanOrEqual(3);
    await expect(page.locator('#breadcrumb .crumb-current')).toHaveText('Morceaux');
  });
});
