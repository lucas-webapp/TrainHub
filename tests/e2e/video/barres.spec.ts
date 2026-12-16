// MODULE « video » — BARRES TEMPS / VOLUME / VITESSE à côté de chaque vidéo (réglage « Barres de réglage », propre à l'appareil). Observé en boîte noire (13/12/2026) : le lecteur n'est interrogé que 4 fois par seconde et
// seulement quand les barres sont affichées ; une COMMANDE n'est envoyée que quand on agit : setVolume pendant le déplacement, seekTo et setPlaybackRate UNE fois, au relâchement. Le faux lecteur (aide-video.ts) enregistre ces commandes.
import { test, expect } from '../support/fixtures';
import * as V from './aide-video';

test.describe('Vidéo : barres temps, volume, vitesse @video', () => {
  test('la barre de temps suit la lecture (position, durée) sans rien commander au lecteur @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [V.WATCH()], { duree: 200 });
    const c = V.carte(page);
    await V.lecteurPret(page);
    await expect(V.valeurTemps(c)).toHaveText('0:00 / 3:20');
    await expect(V.barreTemps(c)).toBeEnabled();
    await V.reglerJoueur(page, V.ID, { time: 50 });
    await expect(V.valeurTemps(c)).toHaveText('0:50 / 3:20');
    await expect(V.barreTemps(c)).toHaveValue('250');
    await V.reglerJoueur(page, V.ID, { time: 125 });   // 125 s
    await expect(V.valeurTemps(c)).toHaveText('2:05 / 3:20');
    expect(await V.appels(page)).toEqual([]);
  });

  test('une vidéo de plus d\'une heure affiche les heures (1:02:03 / 1:30:00)', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [V.WATCH()], { duree: 5400 });
    await V.lecteurPret(page);
    await V.reglerJoueur(page, V.ID, { time: 3723 });
    await expect(V.valeurTemps(V.carte(page))).toHaveText('1:02:03 / 1:30:00');
  });

  test('déplacer la barre de temps : l\'affichage suit pendant le geste, UNE seule commande seekTo au relâchement @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [V.WATCH()], { duree: 200 });
    const c = V.carte(page);
    await V.lecteurPret(page);
    await expect(V.barreTemps(c)).toBeEnabled();
    // Pendant le déplacement (événements « input » seuls) : affichage, aucune commande.
    await V.barreTemps(c).evaluate((e: HTMLInputElement) => { e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); e.value = '500'; e.dispatchEvent(new Event('input', { bubbles: true })); });
    await expect(V.valeurTemps(c)).toHaveText('1:40 / 3:20');
    expect(await V.nombreAppels(page, 'seek')).toBe(0);
    // Le suivi du lecteur ne ramène pas la barre en arrière pendant qu'on la tient.
    await V.reglerJoueur(page, V.ID, { time: 10 });
    await expect(V.valeurTemps(c)).toHaveText('1:40 / 3:20');
    // Relâchement : un seul seekTo, à la bonne seconde.
    await V.barreTemps(c).evaluate((e: HTMLInputElement) => e.dispatchEvent(new Event('change', { bubbles: true })));
    await expect.poll(() => V.nombreAppels(page, 'seek')).toBe(1);
    expect((await V.dernierAppel(page, 'seek'))!.arg).toBeCloseTo(100, 5);
    await V.reglerJoueur(page, V.ID, { time: 100 });
    await expect(V.valeurTemps(c)).toHaveText('1:40 / 3:20');
  });

  test('un clic sur la barre de temps (souris) déplace la lecture à cet endroit', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [V.WATCH()], { duree: 200 });
    const c = V.carte(page);
    await V.lecteurPret(page);
    await expect(V.barreTemps(c)).toBeEnabled();
    await V.barreTemps(c).fill('250');   // 25 % de 200 s
    await expect.poll(() => V.nombreAppels(page, 'seek')).toBe(1);
    expect((await V.dernierAppel(page, 'seek'))!.arg).toBeCloseTo(50, 5);
  });

  test('vitesse : de 50 % à 125 % par pas de 5 ; la commande part UNE fois, au relâchement @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [V.WATCH()], { vitesses: [0.5, 0.75, 1, 1.25, 1.5] });
    const c = V.carte(page);
    await V.lecteurPret(page);
    await expect(V.barreVitesse(c)).toHaveAttribute('min', '50');
    await expect(V.barreVitesse(c)).toHaveAttribute('max', '125');
    await expect(V.barreVitesse(c)).toHaveAttribute('step', '5');
    await expect(V.valeurVitesse(c)).toHaveText('100 %');
    // Pendant le geste : affichage seulement.
    await V.barreVitesse(c).evaluate((e: HTMLInputElement) => { e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); e.value = '75'; e.dispatchEvent(new Event('input', { bubbles: true })); });
    await expect(V.valeurVitesse(c)).toHaveText('75 %');
    expect(await V.nombreAppels(page, 'setRate')).toBe(0);
    await V.barreVitesse(c).evaluate((e: HTMLInputElement) => e.dispatchEvent(new Event('change', { bubbles: true })));
    await expect.poll(() => V.nombreAppels(page, 'setRate')).toBe(1);
    expect((await V.dernierAppel(page, 'setRate'))!.arg).toBe(0.75);
    expect((await V.joueur(page))!.rate).toBe(0.75);
    await expect(V.valeurVitesse(c)).toHaveText('75 %');
  });

  test('vitesse : l\'affichage suit la vitesse RÉELLEMENT appliquée par YouTube quand elle diffère de la demande', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [V.WATCH()], { vitesses: [0.5, 1, 1.5, 2] });
    const c = V.carte(page);
    await V.lecteurPret(page);
    await V.barreVitesse(c).fill('70');   // YouTube n'accepte que 0,5 / 1 / 1,5 / 2 : il arrondit à 0,5
    await expect.poll(async () => (await V.joueur(page))!.rate).toBe(0.5);
    await expect(V.valeurVitesse(c)).toHaveText('50 %');
    await expect(V.barreVitesse(c)).toHaveValue('50');
  });

  test('vitesse hors course (150 %, réglée dans YouTube) : le texte dit 150 %, la barre reste au bout de sa course (125)', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [V.WATCH()], { vitesse: 1.5, vitesses: [0.5, 1, 1.5, 2] });
    const c = V.carte(page);
    await V.lecteurPret(page);
    await expect(V.valeurVitesse(c)).toHaveText('150 %');
    await expect(V.barreVitesse(c)).toHaveValue('125');
  });

  test('le bouton « Barres temps et volume » masque les barres, coupe leur suivi et se retient (trainhub.ytBars.v1) @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [V.WATCH()]);
    const c = V.carte(page);
    await V.lecteurPret(page);
    await expect(V.barreTemps(c)).toBeVisible();
    await expect(V.boutonBarres(c)).toHaveClass(/gs-yt-bars-btn-on/);
    await V.boutonBarres(c).click();
    await expect(V.barreTemps(c)).toBeHidden();
    await expect(V.barreVolume(c)).toBeHidden();
    await expect(V.barreVitesse(c)).toBeHidden();
    await expect(c).toHaveClass(/gs-yt-bars-off/);
    await expect(V.boutonBarres(c)).not.toHaveClass(/gs-yt-bars-btn-on/);
    expect(await V.reglage(page, 'trainhub.ytBars.v1')).toBe('0');
    // Suivi coupé : le temps du lecteur n'est plus lu (la valeur affichée ne bouge plus).
    await V.reglerJoueur(page, V.ID, { time: 120 });
    await expect(V.valeurTemps(c)).not.toHaveText('2:00 / 3:20');
    await V.boutonBarres(c).click();
    await expect(V.barreTemps(c)).toBeVisible();
    await expect(V.valeurTemps(c)).toHaveText('2:00 / 3:20');
    expect(await V.reglage(page, 'trainhub.ytBars.v1')).toBe('1');
    expect(await V.appels(page)).toEqual([]);
  });

  test('barres masquées au départ (réglage retenu) : la carte démarre sans barres, et un rechargement garde le choix', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [V.WATCH()], {}, { 'trainhub.ytBars.v1': '0' });
    const c = V.carte(page);
    await expect(c).toHaveClass(/gs-yt-bars-off/);
    await expect(V.barreTemps(c)).toBeHidden();
    await page.reload();
    await V.ouvrirTechnique(page);
    await V.onglet(V.fiche(page, 'Gamme'), 'Vidéos').click();
    await expect(V.carte(page)).toHaveClass(/gs-yt-bars-off/);
  });

  test('l\'interrupteur d\'une carte met à jour toutes les cartes affichées', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [V.WATCH(), V.WATCH('zyxwvutsrq')]);
    await V.lecteurPret(page);
    await V.boutonBarres(V.carte(page, 0)).click();
    await expect(V.carte(page, 1)).toHaveClass(/gs-yt-bars-off/);
    await expect(V.barreTemps(V.carte(page, 1))).toBeHidden();
  });

});

// Les tests du VOLUME tournent avec l'identité d'un navigateur de bureau sur tous les projets : sur iPhone / iPad, l'appli ne commande pas le volume (voir plus bas).
const UA_BUREAU = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
test.describe('Vidéo : barres, volume (hors Apple) @video', () => {
  test.use({ userAgent: UA_BUREAU });

  test('sans durée connue (lecteur pas prêt), les barres restent grisées et rien n\'est commandé', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [V.WATCH()], { sansPret: [V.ID] });
    const c = V.carte(page);
    await expect(c.locator('iframe')).toBeVisible();
    await expect(V.valeurTemps(c)).toHaveText('–:– / –:–');
    await expect(V.barreTemps(c)).toBeDisabled();
    await expect(V.barreVolume(c)).toBeDisabled();
    await expect(V.barreVitesse(c)).toBeDisabled();
    await expect(V.valeurVolume(c)).toHaveText('–');
    expect(await V.appels(page)).toEqual([]);
  });


  test('volume : la valeur du lecteur est affichée ; déplacer la barre envoie setVolume pendant le geste ; muet = 0 %', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [V.WATCH()], { volume: 70 });
    const c = V.carte(page);
    await V.lecteurPret(page);
    await expect(V.valeurVolume(c)).toHaveText('70 %');
    await expect(V.barreVolume(c)).toHaveValue('70');
    await V.barreVolume(c).fill('35');
    await expect(V.valeurVolume(c)).toHaveText('35 %');
    await expect.poll(async () => (await V.joueur(page))!.volume).toBe(35);
    expect((await V.dernierAppel(page, 'setVolume'))!.arg).toBe(35);
    await V.reglerJoueur(page, V.ID, { muted: true });
    await expect(V.valeurVolume(c)).toHaveText('0 %');
  });


  test('volume : monter la barre d\'une vidéo muette la réactive (unMute) avant de régler le volume', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [V.WATCH()], { volume: 50, muet: true });
    const c = V.carte(page);
    await V.lecteurPret(page);
    await expect(V.valeurVolume(c)).toHaveText('0 %');
    await V.barreVolume(c).fill('40');
    await expect.poll(() => V.nombreAppels(page, 'unMute')).toBe(1);
    expect((await V.joueur(page))!.muted).toBe(false);
    expect((await V.dernierAppel(page, 'setVolume'))!.arg).toBe(40);
  });


  test('volume de départ (Paramètres › Vidéos) : appliqué UNE fois quand le lecteur est prêt ; « Automatique » ne touche à rien', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [V.WATCH()], { volume: 100 }, { 'trainhub.ytStartVolume.v1': '30' });
    await V.lecteurPret(page);
    await expect.poll(async () => (await V.joueur(page))!.volume).toBe(30);
    expect(await V.nombreAppels(page, 'setVolume')).toBe(1);
    await expect(V.valeurVolume(V.carte(page))).toHaveText('30 %');
  });


  test('sans volume de départ, aucune commande n\'est envoyée et le volume de YouTube est montré tel quel', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [V.WATCH()], { volume: 64 });
    await V.lecteurPret(page);
    await expect(V.valeurVolume(V.carte(page))).toHaveText('64 %');
    expect(await V.appels(page)).toEqual([]);
  });
});

test.describe('Vidéo : barres sur un appareil Apple (iOS ignore le volume d\'une page web) @video', () => {
  test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1' });

  test('la barre de volume affiche « appareil » et reste grisée ; le volume de départ n\'est pas envoyé ; la vitesse et le temps restent actifs', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [V.WATCH()], {}, { 'trainhub.ytStartVolume.v1': '30' });
    const c = V.carte(page);
    await V.lecteurPret(page);
    await expect(V.barreTemps(c)).toBeEnabled();
    await expect(V.valeurVolume(c)).toHaveText('appareil');
    await expect(V.barreVolume(c)).toBeDisabled();
    await expect(V.barreVitesse(c)).toBeEnabled();
    expect(await V.nombreAppels(page, 'setVolume')).toBe(0);
  });
});
