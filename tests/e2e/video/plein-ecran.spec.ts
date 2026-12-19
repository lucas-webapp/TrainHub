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

test.describe('Vidéo : double-clic sur la vidéo (souris) @video @ordinateur', () => {
  // L'iPad (écran tactile, pas de survol) n'a pas la couche de double-clic : voulu (le double-appui appartient à YouTube), vérifié dans « sur un écran tactile » ci-dessous.
  test.beforeEach(({}, testInfo) => { test.skip(testInfo.project.name === 'tablette', 'écran tactile : pas de couche de double-clic (voulu)'); });
  test('double-clic sur la vidéo en lecture = même chemin que le bouton, avec la même reprise ; le journal le note @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    await jouer(page);
    await expect(V.coucheDouble(V.carte(page))).toHaveClass(/gs-yt-dbl-on/);
    await V.coucheDouble(V.carte(page)).dblclick();
    await expect.poll(() => V.elementPleinEcran(page)).toBe('IFRAME');
    const j = await V.attendreJournal(page, /double-clic sur la vidéo → plein écran/);
    expect(j.some((l) => /bouton TrainHub, demande de plein écran/.test(l))).toBe(true);
    await expect.poll(async () => await V.historique(page)).toEqual([1, 2, 1]);
  });

  test('la couche du double-clic n\'est active que pendant la lecture (jamais en pause ni avant le démarrage)', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    const couche = V.coucheDouble(V.carte(page));
    await expect(couche).not.toHaveClass(/gs-yt-dbl-on/);
    await jouer(page);
    await expect(couche).toHaveClass(/gs-yt-dbl-on/);
    await V.forcerEtat(page, V.ID, 2);
    await expect(couche).not.toHaveClass(/gs-yt-dbl-on/);
    await V.forcerEtat(page, V.ID, 0);
    await expect(couche).not.toHaveClass(/gs-yt-dbl-on/);
  });

  // v293 : « je ne peux pas ignorer les publicités ». Le bouton « Ignorer » de YouTube est en bas à droite de l'image ; la couche transparente du double-clic ne doit jamais
  // le recouvrir. Deux garde-fous indépendants : le bord droit reste libre en permanence, et la couche s'éteint tout à fait quand le lecteur annonce l'identifiant d'une PUB.
  // (Le faux lecteur imite cela par `pub: true`, voir getVideoData dans aide-video.ts : une vraie publicité n'est pas testable ici, à vérifier sur le navigateur.)
  test('la couche du double-clic ne recouvre jamais le bord droit, où YouTube met « Ignorer » ; et elle s\'éteint pendant une publicité', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    await jouer(page);
    const couche = V.coucheDouble(V.carte(page));
    await expect(couche).toHaveClass(/gs-yt-dbl-on/);
    const cadreBox = (await V.carte(page).locator('.gs-yt-frame').boundingBox())!;
    const coucheBox = (await couche.boundingBox())!;
    // 1) Géométrie : au moins 150 px libres à droite de la couche, quelle que soit la largeur de la vidéo.
    expect(cadreBox.x + cadreBox.width - (coucheBox.x + coucheBox.width)).toBeGreaterThanOrEqual(150);
    // 2) L'endroit habituel du bouton « Ignorer » (bas droite, au-dessus des commandes) n'est pas capté par la couche.
    const pointIgnorer = { x: cadreBox.x + cadreBox.width - 70, y: cadreBox.y + cadreBox.height - 75 };
    const surCouche = () => page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.gs-yt-dbl'), pointIgnorer);
    expect(await surCouche()).toBe(false);
    // 3) Pendant une publicité (identifiant annoncé ≠ celui de la carte), la couche est éteinte même si l'état est « lecture » ; elle revient à la fin de la pub.
    await V.reglerJoueur(page, V.ID, { pub: true });
    await expect(couche).not.toHaveClass(/gs-yt-dbl-on/);
    expect((await V.joueur(page, V.ID))!.state).toBe(1);
    await V.reglerJoueur(page, V.ID, { pub: false });
    await expect(couche).toHaveClass(/gs-yt-dbl-on/);
  });

  test('un simple clic sur la vidéo en lecture la met en pause (après un court délai, pour ne pas confondre avec un double-clic)', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    await jouer(page);
    await V.coucheDouble(V.carte(page)).click();
    await expect.poll(() => V.nombreAppels(page, 'pause')).toBe(1);
    await expect.poll(async () => (await V.joueur(page))!.state).toBe(2);
    expect(await V.elementPleinEcran(page)).toBeNull();
  });
});

test.describe('Vidéo : plein écran au doigt @video', () => {
  test('sur un écran tactile (sans survol), pas de couche de double-clic (le double-appui appartient à YouTube) ; à la souris, elle existe ; le bouton « Plein écran » est toujours là @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    const souris = await page.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches);
    await expect(V.coucheDouble(V.carte(page))).toHaveCount(souris ? 1 : 0);
    await expect(V.boutonPleinEcran(V.carte(page))).toBeVisible();
    const b = (await V.boutonPleinEcran(V.carte(page)).boundingBox())!;
    expect(b.width).toBeGreaterThanOrEqual(40);
    expect(b.height).toBeGreaterThanOrEqual(24);
  });
});
