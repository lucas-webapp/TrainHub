// MODULE « video » — DIAGNOSTIC D'UNE PUBLICITÉ SANS BOUTON « IGNORER » (v299). Cause trouvée chez l'utilisateur (23/12/2026) : un bloqueur de pubs (AdGuard) qui laisse l'interface de la pub cassée dans le lecteur intégré ;
// rien à corriger dans l'appli. Le journal des vidéos note, à chaque démarrage de lecture, l'élément au point du bouton « Ignorer » et la taille de l'iframe, pour pouvoir écarter une couche de TrainHub (le point est le lecteur).
// (La commande qui devait couper les sous-titres, v297, n'avait aucun effet : retirée en v300.)
import { test, expect } from '../support/fixtures';
import * as V from './aide-video';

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
