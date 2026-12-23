// MODULE « video » — SOUS-TITRES. YouTube applique ceux du compte / du navigateur, y compris à l'image des publicités (même lecteur). Depuis v297, TrainHub décharge le module de sous-titres
// du lecteur (`unloadModule`) à chaque démarrage de lecture ou de mise en mémoire ; rien n'est envoyé tant que la vidéo ne démarre pas (les autres tests exigent « aucune commande au démarrage »).
// Le faux lecteur enregistre l'appel ; l'effet réel sur l'image de YouTube, lui, n'est pas vérifiable ici.
import { test, expect } from '../support/fixtures';
import * as V from './aide-video';

test.describe('Vidéo : sous-titres coupés @video', () => {
  test('au démarrage de la lecture, le module de sous-titres est déchargé ; avant, aucune commande n\'est envoyée @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    expect(await V.appels(page)).toEqual([]);
    await V.forcerEtat(page, V.ID, 3);   // la publicité se met en mémoire avant la vidéo
    await expect.poll(async () => (await V.appels(page)).filter((a) => a.name === 'unloadModule').map((a) => a.arg)).toEqual(['captions', 'cc']);
    await V.forcerEtat(page, V.ID, 1);   // puis la lecture
    await expect.poll(() => V.nombreAppels(page, 'unloadModule')).toBe(4);
  });

  test('une pause ne renvoie rien', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    await V.forcerEtat(page, V.ID, 2);
    await V.forcerEtat(page, V.ID, 5);
    expect(await V.nombreAppels(page, 'unloadModule')).toBe(0);
  });
});

test.describe('Vidéo : journal de diagnostic (bouton « Ignorer » introuvable) @video', () => {
  test('au démarrage de la lecture, le journal dit ce qui se trouve au point du bouton « Ignorer » (le lecteur) ', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    await V.carte(page).locator('.gs-yt-frame').scrollIntoViewIfNeeded();
    await V.forcerEtat(page, V.ID, 1);
    const j = await V.attendreJournal(page, /au point du bouton « Ignorer » \(bas-droite de l'image\) : IFRAME/);
    expect(j.some((l) => /image \d+×\d+/.test(l))).toBe(true);
  });
});
