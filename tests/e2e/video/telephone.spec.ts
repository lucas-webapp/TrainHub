// MODULE « video » — LECTEURS AU TÉLÉPHONE (≤ 700 px : Pixel 7 et iPhone 15) et mise en page avec des polices plus larges (celles de la CI diffèrent de celles de la VM : on les simule par un espacement des lettres plus grand).
// Observé en boîte noire (13/12/2026) : les barres Temps / Volume / Vitesse passent SOUS la vidéo sur écran étroit ; le bouton « Plein écran » fait ≥ 54 × 28 px ; au doigt, pas de couche de double-clic.
// On clique (`click`) plutôt que `tap` : sur WebKit-Linux un `tap()` ne produit pas toujours de `click` (ENV-MO-01, voir le module mobile). Les gestes réels (plein écran au doigt, clavier iOS) sont à vérifier sur iPhone.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import * as V from './aide-video';

const dansLEcran = async (page: Page, loc: import('@playwright/test').Locator, nom: string) => {
  const r = (await loc.boundingBox())!, vue = page.viewportSize()!;
  expect(r.x, `${nom} : bord gauche`).toBeGreaterThanOrEqual(-0.5);
  expect(r.x + r.width, `${nom} : bord droit`).toBeLessThanOrEqual(vue.width + 0.5);
};
const pasDeDebordement = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);

test.describe('Vidéo : au téléphone @video @mobile', () => {
  test('la fiche : la carte et ses barres tiennent dans la largeur, les barres sont SOUS la vidéo, la page ne glisse pas de côté @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    const c = V.carte(page);
    await dansLEcran(page, c, 'carte');
    const cadreBox = (await c.locator('.gs-yt-frame').boundingBox())!, cote = (await c.locator('.gs-yt-side').boundingBox())!;
    expect(cote.y).toBeGreaterThanOrEqual(cadreBox.y + cadreBox.height - 1);   // en dessous, pas à droite
    for (const b of [V.barreTemps(c), V.barreVolume(c), V.barreVitesse(c), V.boutonBarres(c), V.boutonPleinEcran(c)]) await dansLEcran(page, b, 'commande');
    await pasDeDebordement(page);
  });

  test('en session : lecteurs, bascule et ✕ tiennent dans l\'écran ; le ✕ « Fermer la vidéo » et « Plein écran » se touchent du doigt (≥ 24 px) @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await V.lancerSeance(page, ouvrirAppli, baseURL!, [{ titre: 'Gamme', liens: [{ label: 'Tablature', url: V.WATCH() }, { label: 'Sans basse', url: V.WATCH('zyxwvutsrq') }] }]);
    await V.lecteurPret(page);
    await expect(V.cartes(page)).toHaveCount(2);
    for (const i of [0, 1]) {
      await dansLEcran(page, V.carte(page, i), `carte ${i}`);
      for (const b of [V.boutonFermer(V.carte(page, i)), V.boutonPleinEcran(V.carte(page, i)), V.boutonBarres(V.carte(page, i))]) {
        const r = (await b.boundingBox())!;
        expect(r.width, 'largeur de la cible').toBeGreaterThanOrEqual(24);
        expect(r.height, 'hauteur de la cible').toBeGreaterThanOrEqual(24);
      }
    }
    await dansLEcran(page, V.basculeSession(page), 'bascule');
    await pasDeDebordement(page);
  });

  test('les barres Temps / Volume / Vitesse sont assez épaisses pour le doigt (zone d\'appui ≥ 24 px de haut)', async ({ page, ouvrirAppli, baseURL }) => {
    test.fail(true, 'VI-03 : au téléphone les trois barres (Temps, Volume, Vitesse) ne font que 22 px de haut (cible tactile < 24 px)');
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    for (const b of [V.barreTemps(V.carte(page)), V.barreVolume(V.carte(page)), V.barreVitesse(V.carte(page))]) {
      const r = (await b.boundingBox())!;
      expect(r.height).toBeGreaterThanOrEqual(24);
    }
  });

  test('plein écran refusé (iPhone) : le grand lecteur couvre l\'écran, « Réduire » le referme', async ({ page, ouvrirAppli, baseURL }) => {
    await page.addInitScript(() => { (Element.prototype as any).requestFullscreen = undefined; });
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    const c = V.carte(page);
    await V.boutonPleinEcran(c).click();
    await expect(c).toHaveClass(/gs-yt-large/);
    await dansLEcran(page, c, 'grand lecteur');
    const r = (await c.boundingBox())!, vue = page.viewportSize()!;
    expect(r.height).toBeGreaterThan(vue.height * 0.85);
    await V.boutonPleinEcran(c).click();
    await expect(c).not.toHaveClass(/gs-yt-large/);
  });
});

test.describe('Vidéo : polices plus larges (CI) @video', () => {
  test('un nom de lien très long et des polices larges ne font pas déborder la carte : l\'en-tête garde ses trois boutons dans la carte', async ({ page, ouvrirAppli, baseURL }) => {
    await page.addInitScript(() => { const s = document.createElement('style'); s.textContent = '*{letter-spacing:.09em !important; word-spacing:.2em !important}'; document.addEventListener('DOMContentLoaded', () => document.head.appendChild(s)); });
    await V.lancerSeance(page, ouvrirAppli, baseURL!, [{ titre: 'Gamme', liens: [{ label: 'Une vidéo dont le nom est vraiment très long pour vérifier que les boutons restent dans la carte même avec des polices plus larges', url: V.WATCH() }] }]);
    await V.lecteurPret(page);
    const c = V.carte(page);
    const rc = (await c.boundingBox())!;
    for (const b of [V.boutonFermer(c), V.boutonPleinEcran(c), V.boutonBarres(c)]) {
      await expect(b).toBeVisible();
      const r = (await b.boundingBox())!;
      expect(r.x).toBeGreaterThanOrEqual(rc.x - 0.5);
      expect(r.x + r.width).toBeLessThanOrEqual(rc.x + rc.width + 0.5);
    }
    await dansLEcran(page, c, 'carte');
    await pasDeDebordement(page);
    // Les valeurs Temps / Volume / Vitesse restent dans leur rangée.
    for (const v of [V.valeurTemps(c), V.valeurVolume(c), V.valeurVitesse(c)]) {
      const r = (await v.boundingBox())!;
      expect(r.x + r.width).toBeLessThanOrEqual(rc.x + rc.width + 0.5);
    }
  });
});
