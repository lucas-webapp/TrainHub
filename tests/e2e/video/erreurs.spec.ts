// MODULE « video » — ERREURS : vidéo illisible (supprimée, privée, intégration refusée), API YouTube injoignable (hors ligne) ou muette. Observé en boîte noire (13/12/2026) : la carte garde son cadre mais affiche
// un message et un lien « Ouvrir sur YouTube » (seul cas où l'appli propose ce lien : le lecteur n'affiche alors pas le sien). Une carte en erreur ne gêne pas les autres ; une page rechargée / un nouvel affichage réessaie.
import { test, expect } from '../support/fixtures';
import * as V from './aide-video';

const ID2 = 'zyxwvutsrq';

test.describe('Vidéo : erreurs @video', () => {
  test('une vidéo illisible : message « Cette vidéo ne peut pas être lue ici. » et lien « Ouvrir sur YouTube » vers l\'adresse du lien @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [{ label: 'Privée', url: V.WATCH() + '&t=30' }], { erreurs: [V.ID] });
    const m = V.message(V.carte(page));
    await expect(m).toBeVisible();
    await expect(m).toContainText('Cette vidéo ne peut pas être lue ici.');
    const lien = m.getByRole('link', { name: 'Ouvrir sur YouTube' });
    await expect(lien).toHaveAttribute('href', V.WATCH() + '&t=30');
    await expect(lien).toHaveAttribute('target', '_blank');
    await expect(lien).toHaveAttribute('rel', 'noopener noreferrer');
    // Pas de lecteur prêt : les barres restent grisées.
    await expect(V.barreTemps(V.carte(page))).toBeDisabled();
    expect(await V.appels(page)).toEqual([]);
  });

  test('une vidéo qui marche n\'affiche aucun message (zone masquée)', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    await expect(V.message(V.carte(page))).toBeHidden();
  });

  test('une carte en erreur ne gêne pas les autres : la deuxième se lit normalement', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [V.WATCH(), V.WATCH(ID2)], { erreurs: [V.ID] });
    await expect(V.message(V.carte(page, 0))).toBeVisible();
    await expect(V.message(V.carte(page, 1))).toBeHidden();
    await V.lecteurPret(page, ID2);
    await expect(V.barreTemps(V.carte(page, 1))).toBeEnabled();
  });

  test('en session, la vidéo illisible affiche le même message, et son ✕ la retire @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await V.lancerSeance(page, ouvrirAppli, baseURL!, [{ titre: 'Gamme', liens: [{ label: 'Cassée', url: V.WATCH() }, { label: 'Bonne', url: V.WATCH(ID2) }] }], { erreurs: [V.ID] });
    await expect(V.message(V.carte(page, 0))).toContainText('Cette vidéo ne peut pas être lue ici.');
    await V.lecteurPret(page, ID2);
    await V.boutonFermer(V.carte(page, 0)).click();
    await expect(V.cartes(page)).toHaveCount(1);
    await expect(V.titreCarte(V.carte(page))).toHaveText('Bonne');
  });

  test('YouTube injoignable (hors ligne) : « Lecteur YouTube indisponible (hors ligne ?). » avec le lien ; aucune erreur dans la console @critique', async ({ page, ouvrirAppli, baseURL }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [V.WATCH()], { sansApi: true });
    const m = V.message(V.carte(page));
    await expect(m).toContainText('Lecteur YouTube indisponible (hors ligne ?).');
    await expect(m.getByRole('link', { name: 'Ouvrir sur YouTube' })).toHaveAttribute('href', V.WATCH());
    await expect(V.carte(page).locator('iframe')).toHaveCount(0);
    expect(erreurs).toEqual([]);
  });

  test('l\'API injoignable puis revenue : la carte garde son message jusqu\'à ce qu\'on la recrée (rechargement), puis le lecteur se charge', async ({ page, ouvrirAppli, baseURL }) => {
    const reglages = { sansApi: true };
    const f = await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [V.WATCH()], reglages);
    await expect(V.message(V.carte(page))).toContainText('indisponible');
    reglages.sansApi = false;
    await f.getByRole('button', { name: /masquer$/ }).click();
    await f.getByRole('button', { name: /afficher$/ }).click();
    await expect(V.message(V.carte(page))).toBeVisible();   // la même carte revient : elle ne réessaie pas toute seule
    await page.reload();
    await V.ouvrirTechnique(page);
    await V.onglet(V.fiche(page, 'Gamme'), 'Vidéos').click();
    await expect(V.carte(page).locator('iframe')).toBeVisible();
    await V.lecteurPret(page);
    await expect(V.message(V.carte(page))).toBeHidden();
  });

  test('API chargée mais muette (pas d\'objet YT) : après 10 s, même message « indisponible » (le chargement n\'attend pas indéfiniment)', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [V.WATCH()], { sansYT: true });
    await expect(V.message(V.carte(page))).toContainText('Lecteur YouTube indisponible (hors ligne ?).', { timeout: 16_000 });
  });

  test('hors session, une vidéo en erreur n\'empêche ni la lecture des liens, ni de retirer le lien', async ({ page, ouvrirAppli, baseURL }) => {
    const f = await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [V.WATCH()], { erreurs: [V.ID] });
    await expect(V.message(V.carte(page))).toBeVisible();
    await f.getByRole('link', { name: 'YouTube' }).first().getByTitle('Retirer ce lien').click();
    await expect(V.cartes(page)).toHaveCount(0);
    await expect(V.onglet(f, 'Vidéos')).toHaveCount(0);
  });
});
