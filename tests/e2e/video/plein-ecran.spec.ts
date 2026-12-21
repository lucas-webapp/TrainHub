// MODULE « video » — PLEIN ÉCRAN du lecteur. Observé en boîte noire (13/12/2026) : le bouton « Plein écran » de la carte demande le plein écran de l'IFRAME de YouTube (méthode documentée) ; pas de plein écran possible
// (refus ou API absente) = repli sur un grand lecteur par-dessus la page (`.gs-yt-large`, Échap ou « Réduire » pour en sortir). Sur Safari, la page qui met le cadre en plein écran fait mettre la vidéo en PAUSE par YouTube :
// TrainHub reprend UNE fois la lecture si la pause suit de près (< 1,8 s) un changement de plein écran qu'IL a demandé, jamais une pause voulue. Le faux lecteur (embed.html, `quirk`) imite cette pause ; les états
// annoncés sont ENREGISTRÉS (`historique`) plutôt que guettés. Chaque étape est écrite au « journal des vidéos ».
import { test, expect } from '../support/fixtures';
import * as V from './aide-video';

/** Lance la lecture comme l'utilisateur : un clic DANS le lecteur. */
async function jouer(page: import('@playwright/test').Page, id = V.ID) {
  await V.cadre(V.carte(page)).locator('#pp').click();
  await expect.poll(async () => (await V.joueur(page, id))!.state).toBe(1);
}
const apresMs = (page: import('@playwright/test').Page, ms: number) => page.evaluate((t) => new Promise<void>((ok) => { const d = Date.now(); const f = () => (Date.now() - d >= t ? ok() : requestAnimationFrame(f)); f(); }), ms);

test.describe('Vidéo : plein écran réel du navigateur @video @ordinateur', () => {
  // ENV-VI-01 : l'iPad émulé par Playwright (WebKit sous Linux) n'a PAS `Element.requestFullscreen` (comme un iPhone) : l'appli passe alors au grand lecteur (testé plus bas, partout) ; le vrai plein écran n'y est pas vérifiable.
  test.beforeEach(({}, testInfo) => { test.fixme(testInfo.project.name === 'tablette', 'ENV-VI-01 : pas de requestFullscreen sur l\'iPad émulé (WebKit sous Linux) : le plein écran réel est à vérifier sur un vrai iPad / Safari.'); });
  test('le bouton met le lecteur (iframe) en plein écran ; YouTube se met en pause : TrainHub reprend la lecture UNE fois, et le journal le dit @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    await jouer(page);
    await V.boutonPleinEcran(V.carte(page)).click();
    await expect.poll(() => V.elementPleinEcran(page)).toBe('IFRAME');
    await expect.poll(async () => await V.historique(page), { message: 'lecture → pause (YouTube) → lecture (reprise de TrainHub)' }).toEqual([1, 2, 1]);
    const j = await V.attendreJournal(page, /pause juste après un changement de plein écran → reprise automatique/);
    expect(j.some((l) => /bouton TrainHub, demande de plein écran sur IFRAME \(état : lecture\)/.test(l))).toBe(true);
    expect(j.some((l) => /plein écran accordé/.test(l))).toBe(true);
    expect(j.some((l) => /plein écran entré \(demandé par TrainHub, état : lecture\)/.test(l))).toBe(true);
    expect(await V.nombreAppels(page, 'play')).toBe(1);   // une seule relance, pas de boucle
  });

  test('à la sortie du plein écran (Échap) la lecture continue aussi, avec une seule reprise de plus au plus', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    await jouer(page);
    await V.boutonPleinEcran(V.carte(page)).click();
    await expect.poll(() => V.elementPleinEcran(page)).toBe('IFRAME');
    await expect.poll(async () => (await V.historique(page)).length).toBe(3);   // [1, 2, 1]
    await page.evaluate(() => document.exitFullscreen());
    await expect.poll(() => V.elementPleinEcran(page)).toBeNull();
    await V.attendreJournal(page, /plein écran quitté \(demandé par TrainHub/);
    await apresMs(page, 1200);   // laisse passer une éventuelle pause de YouTube à la sortie, et sa reprise
    const h = await V.historique(page);
    expect(h.at(-1)).toBe(1);   // la lecture est bien en cours à la fin
    expect(h.filter((e) => e === 2).length).toBe(await V.nombreAppels(page, 'play'));   // chaque pause de YouTube a été reprise une fois, ni plus ni moins
  });

  test('une pause VOULUE par l\'utilisateur, plus tard, n\'est jamais défaite', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    await jouer(page);
    await V.boutonPleinEcran(V.carte(page)).click();
    await expect.poll(async () => (await V.historique(page)).length).toBe(3);
    await apresMs(page, 2300);   // au-delà de la fenêtre de 1,8 s
    await page.evaluate(() => document.exitFullscreen());
    await expect.poll(() => V.elementPleinEcran(page)).toBeNull();
    // La sortie du plein écran peut elle-même provoquer une pause de YouTube, reprise de la même façon : on attend que tout soit posé.
    await V.attendreJournal(page, /plein écran quitté \(demandé par TrainHub/);
    await expect.poll(async () => (await V.joueur(page))!.state).toBe(1);
    await apresMs(page, 800);
    const avant = await V.nombreAppels(page, 'play');
    await V.cadre(V.carte(page)).locator('#pp').click();   // l'utilisateur met en pause
    await expect.poll(async () => (await V.joueur(page))!.state).toBe(2);
    await apresMs(page, 2300);
    expect((await V.joueur(page))!.state).toBe(2);
    expect(await V.nombreAppels(page, 'play')).toBe(avant);   // aucune relance après la pause voulue
  });

  test('une vidéo déjà en pause le reste en plein écran : rien n\'est relancé', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    await V.boutonPleinEcran(V.carte(page)).click();
    await expect.poll(() => V.elementPleinEcran(page)).toBe('IFRAME');
    await V.attendreJournal(page, /plein écran entré \(demandé par TrainHub, état : pas démarrée\)/);
    await apresMs(page, 1500);
    expect(await V.nombreAppels(page, 'play')).toBe(0);
    expect((await V.joueur(page))!.state).toBe(-1);
  });

  test('YouTube qui ne se met PAS en pause (sans « quirk ») : la lecture continue et TrainHub ne relance rien', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [V.WATCH()], { quirk: false });
    await V.lecteurPret(page);
    await jouer(page);
    await V.boutonPleinEcran(V.carte(page)).click();
    await expect.poll(() => V.elementPleinEcran(page)).toBe('IFRAME');
    await V.attendreJournal(page, /plein écran accordé/);
    await apresMs(page, 1500);
    expect(await V.historique(page)).toEqual([1]);
    expect(await V.nombreAppels(page, 'play')).toBe(0);
  });

  test('le plein écran propre à YouTube (son bouton, dans le lecteur) : rien à reprendre, le journal dit « demandé par YouTube »', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    await jouer(page);
    await V.cadre(V.carte(page)).locator('#fs').click();
    await expect.poll(() => V.elementPleinEcran(page)).toBe('IFRAME');
    const j = await V.attendreJournal(page, /plein écran entré \(demandé par YouTube/);
    await apresMs(page, 1300);
    expect(j.some((l) => /reprise automatique/.test(l))).toBe(false);
    expect(await V.historique(page)).toEqual([1]);
    await page.evaluate(() => document.exitFullscreen());
    await V.attendreJournal(page, /plein écran quitté \(demandé par YouTube/);
    expect(await V.nombreAppels(page, 'play')).toBe(0);
  });

  test('le bouton devient « Réduire » en plein écran, redevient « Plein écran » à la sortie, et son clic (hors plein écran) ouvre / ferme', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    const b = V.boutonPleinEcran(V.carte(page));
    await expect(b).toHaveAttribute('aria-label', 'Plein écran');
    await b.click();
    await expect.poll(() => V.elementPleinEcran(page)).toBe('IFRAME');
    await expect(b).toHaveAttribute('aria-label', 'Réduire');
    // Le bouton est recouvert par la vidéo en plein écran : on le déclenche par le DOM (comme un lecteur d'écran).
    await b.evaluate((e: HTMLElement) => e.click());
    await expect.poll(() => V.elementPleinEcran(page)).toBeNull();
    await expect(b).toHaveAttribute('aria-label', 'Plein écran');
    const j = await V.attendreJournal(page, /bouton TrainHub, sortie du plein écran/);
    expect(j.some((l) => /plein écran quitté \(demandé par TrainHub/.test(l))).toBe(true);
  });

});

test.describe('Vidéo : repli sur le grand lecteur @video @ordinateur', () => {
  test('plein écran refusé par le navigateur : repli sur le grand lecteur (« Réduire », Échap pour en sortir) @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await page.addInitScript(() => { Element.prototype.requestFullscreen = () => Promise.reject(new DOMException('refusé', 'NotAllowedError')); });
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    const c = V.carte(page), b = V.boutonPleinEcran(c);
    await b.click();
    await expect(c).toHaveClass(/gs-yt-large/);
    await expect(page.locator('html')).toHaveClass(/gs-yt-large-open/);
    await expect(b).toHaveAttribute('aria-label', 'Réduire');
    await V.attendreJournal(page, /plein écran refusé \(NotAllowedError\) : repli sur le grand lecteur/);
    // Le grand lecteur est fixé par-dessus la page, tout entier dans la fenêtre, et haut comme elle (à 3 % près des bords).
    const r = (await c.boundingBox())!, vue = page.viewportSize()!;
    expect(await c.evaluate((e) => getComputedStyle(e).position)).toBe('fixed');
    expect(r.x).toBeGreaterThanOrEqual(0); expect(r.x + r.width).toBeLessThanOrEqual(vue.width);
    expect(r.y).toBeGreaterThanOrEqual(0); expect(r.y + r.height).toBeLessThanOrEqual(vue.height);
    expect(r.height).toBeGreaterThan(vue.height * 0.9);
    await page.keyboard.press('Escape');
    await expect(c).not.toHaveClass(/gs-yt-large/);
    await expect(page.locator('html')).not.toHaveClass(/gs-yt-large-open/);
    // Et « Réduire » (clic) ferme aussi le grand lecteur.
    await b.click();
    await expect(c).toHaveClass(/gs-yt-large/);
    await expect(b).toHaveAttribute('aria-label', 'Réduire');
    await b.click();
    await expect(c).not.toHaveClass(/gs-yt-large/);
    await expect(b).toHaveAttribute('aria-label', 'Plein écran');
  });

  test('après Échap sur le grand lecteur, le bouton redevient « Plein écran »', async ({ page, ouvrirAppli, baseURL }) => {
    await page.addInitScript(() => { Element.prototype.requestFullscreen = () => Promise.reject(new DOMException('refusé', 'NotAllowedError')); });
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    const c = V.carte(page), b = V.boutonPleinEcran(c);
    await b.click();
    await expect(c).toHaveClass(/gs-yt-large/);
    await page.keyboard.press('Escape');
    await expect(c).not.toHaveClass(/gs-yt-large/);
    await expect(b).toHaveAttribute('aria-label', 'Plein écran');
  });

  test('navigateur sans API de plein écran (comme l\'iPhone) : repli direct sur le grand lecteur', async ({ page, ouvrirAppli, baseURL }) => {
    await page.addInitScript(() => { (Element.prototype as any).requestFullscreen = undefined; });
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    await V.boutonPleinEcran(V.carte(page)).click();
    await expect(V.carte(page)).toHaveClass(/gs-yt-large/);
    expect(await V.elementPleinEcran(page)).toBeNull();
  });

});

test.describe('Vidéo : plus de couche sur l\'image, reprise après le plein écran de YouTube @video @ordinateur', () => {
  // v294 : la couche transparente du double-clic (v217) est retirée. Elle recouvrait le bouton « Ignorer » des publicités et se disputait le clavier. Le double-clic est celui de YouTube.
  test('aucune couche au-dessus de l\'image : un clic, même en bas à droite (où YouTube met « Ignorer »), atteint le lecteur @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    await jouer(page);
    await expect(V.carte(page).locator('.gs-yt-dbl')).toHaveCount(0);
    const cadre = (await V.carte(page).locator('.gs-yt-frame').boundingBox())!;
    for (const [fx, fy] of [[0.5, 0.5], [0.9, 0.8], [0.1, 0.3]]) {
      const cible = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName, { x: cadre.x + cadre.width * fx, y: cadre.y + cadre.height * fy });
      expect(cible, `point ${fx}/${fy} de l'image`).toBe('IFRAME');
    }
  });

  test('plein écran lancé par YouTube lui-même : si le lecteur se met en pause juste après, TrainHub reprend la lecture UNE fois ; une pause voulue plus tard reste', async ({ page, ouvrirAppli, baseURL }, testInfo) => {
    test.fixme(testInfo.project.name === 'tablette', 'ENV-VI-01 : pas de requestFullscreen sur l\'iPad émulé (WebKit sous Linux) : le plein écran réel ne s\'y teste pas');
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [V.WATCH()], { pauseFs: true });
    await V.lecteurPret(page);
    await jouer(page);
    await V.cadre(V.carte(page)).locator('#fs').click();
    await expect.poll(() => V.elementPleinEcran(page)).toBe('IFRAME');
    const j = await V.attendreJournal(page, /pause juste après un changement de plein écran → reprise automatique/);
    expect(j.some((l) => /plein écran entré \(demandé par YouTube/.test(l))).toBe(true);
    await expect.poll(async () => await V.historique(page)).toEqual([1, 2, 1]);
    expect(await V.nombreAppels(page, 'play')).toBe(1);   // une seule relance, pas de boucle
    await apresMs(page, 2200);                             // hors de la fenêtre de reprise : une pause voulue n'est plus défaite
    await V.cadre(V.carte(page)).locator('#pp').click();
    await expect.poll(async () => (await V.joueur(page))!.state).toBe(2);
    await apresMs(page, 1500);
    expect((await V.joueur(page))!.state).toBe(2);
    expect(await V.nombreAppels(page, 'play')).toBe(1);
  });

  test('plein écran de YouTube sans pause de sa part : rien n\'est relancé', async ({ page, ouvrirAppli, baseURL }, testInfo) => {
    test.fixme(testInfo.project.name === 'tablette', 'ENV-VI-01 : pas de requestFullscreen sur l\'iPad émulé (WebKit sous Linux) : le plein écran réel ne s\'y teste pas');
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    await jouer(page);
    await V.cadre(V.carte(page)).locator('#fs').click();
    await expect.poll(() => V.elementPleinEcran(page)).toBe('IFRAME');
    await apresMs(page, 1800);
    expect(await V.nombreAppels(page, 'play')).toBe(0);
    expect(await V.historique(page)).toEqual([1]);
  });
});

test.describe('Vidéo : plein écran au doigt @video', () => {
  test('au doigt comme à la souris : aucune couche sur l\'image, et le bouton « Plein écran » est toujours là @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    await expect(V.carte(page).locator('.gs-yt-dbl')).toHaveCount(0);
    await expect(V.boutonPleinEcran(V.carte(page))).toBeVisible();
    const b = (await V.boutonPleinEcran(V.carte(page)).boundingBox())!;
    expect(b.width).toBeGreaterThanOrEqual(40);
    expect(b.height).toBeGreaterThanOrEqual(24);
  });
});
