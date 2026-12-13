// MODULE « audio » — LECTEUR AU TÉLÉPHONE (≤ 700 px : Pixel 7 et iPhone 15). Observé en boîte noire (13/12/2026) : la fenêtre flottante du lecteur s'ouvre en bas de l'écran, à 8 px des bords ; les commandes de transport font 36 px
// (Lecture 50 × 40) ; la punaise épingle le lecteur en barre ; les boutons − / + de la vitesse et le ✕ des onglets ne font que 20 × 20 px. On clique (`click`) plutôt que `tap` : sur WebKit-Linux un `tap()` ne produit pas toujours
// de `click` (ENV-MO-01, voir le module mobile). Les gestes réels (appui long, balayage) ne sont pas testés ici : à vérifier sur iPhone.
import { test, expect } from '../support/fixtures';
import * as A from './aide-audio';

test.describe('Audio : lecteur au téléphone @audio @mobile', () => {
  test('le lecteur tient dans l\'écran, la page ne glisse pas de côté, et Lecture / Pause / vitesse se commandent du doigt @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!, [{ nom: 'Un' }, { nom: 'Deux', fichier: 'orig_apres.mp3' }]);
    const vue = page.viewportSize()!;
    const r = (await A.flottant(page).boundingBox())!;
    expect(r.x).toBeGreaterThanOrEqual(0);
    expect(r.x + r.width).toBeLessThanOrEqual(vue.width);
    expect(r.y).toBeGreaterThanOrEqual(0);
    expect(r.y + r.height).toBeLessThanOrEqual(vue.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(vue.width);
    for (const b of [A.lecture(page), A.recommencer(page), A.reculer(page), A.avancer(page), A.arreter(page), A.boucle(page), A.enchainer(page), A.punaise(page), A.fermer(page)]) {
      const c = (await b.boundingBox())!;
      expect(c.x).toBeGreaterThanOrEqual(r.x);
      expect(c.x + c.width).toBeLessThanOrEqual(r.x + r.width + 1);
    }
    await A.lecture(page).click();
    await A.enLecture(page);
    await A.lecture(page).click();
    await A.enPause(page);
    await A.vitesse(page).fill('75');
    await expect(A.texteVitesse(page)).toHaveText('75 %');
    await expect.poll(async () => (await A.media(page)).rate).toBe(0.75);
    await A.onglets(page).nth(1).click();
    await expect(A.titreLecteur(page)).toHaveText('Deux');
  });

  test('épinglé au téléphone : la barre occupe le bas de l\'écran sur toute la largeur, le son continue, et la détacher le remet en fenêtre', async ({ page, ouvrirAppli, baseURL }) => {
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!);
    await A.lecture(page).click();
    await A.enLecture(page);
    await A.punaise(page).click();
    await expect(A.barre(page)).toBeVisible();
    const vue = page.viewportSize()!;
    const r = (await A.barre(page).boundingBox())!;
    expect(Math.round(r.y + r.height)).toBe(vue.height);
    expect(r.x).toBeGreaterThanOrEqual(0);
    expect(r.x + r.width).toBeLessThanOrEqual(vue.width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(vue.width);
    expect(await A.surLeFichier(page)).toBe(1);
    expect((await A.media(page)).paused).toBe(false);
    await A.punaise(page).click();
    await expect(A.flottant(page)).toBeVisible();
    await expect(A.barre(page)).toBeHidden();
    expect((await A.media(page)).paused).toBe(false);
  });

  test('les commandes du lecteur font au moins 24 px de côté (cibles tactiles)', async ({ page, ouvrirAppli, baseURL }) => {
    // AU-01 (mineur) : les boutons − / + de la vitesse (20 × 20 px) et le ✕ de chaque onglet (20 × 20 px) sont sous les 24 px recommandés (WCAG 2.2, 2.5.8) ; même défaut que MO-04 ailleurs dans l'appli.
    test.fail(true, 'AU-01 : boutons − / + de la vitesse (20 px) et ✕ des onglets (20 px) plus petits que 24 px au téléphone.');
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!, [{ nom: 'Un' }, { nom: 'Deux', fichier: 'orig_apres.mp3' }]);
    const petits: string[] = [];
    const cibles = { lecture: A.lecture(page), recommencer: A.recommencer(page), reculer: A.reculer(page), avancer: A.avancer(page), arreter: A.arreter(page), boucle: A.boucle(page), enchainer: A.enchainer(page), muet: A.muet(page),
      ralentir: A.ralentir(page), accelerer: A.accelerer(page), punaise: A.punaise(page), fermer: A.fermer(page), croixOnglet: A.boite(page).locator('.audio-tab-x').first() };
    for (const [nom, loc] of Object.entries(cibles)) {
      const c = (await loc.boundingBox())!;
      if (c.width < 24 || c.height < 24) petits.push(`${nom} ${Math.round(c.width)}×${Math.round(c.height)}`);
    }
    expect(petits, 'commandes de moins de 24 px').toEqual([]);
  });
});
