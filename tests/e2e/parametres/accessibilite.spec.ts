// MODULE « parametres » — ACCESSIBILITÉ du panneau (lecteur d'écran, clavier). Constats de l'état actuel :
//   PA-02 : les interrupteurs (`role=switch`), les listes (`<select>`) et les groupes de choix (`role=radiogroup`) n'ont AUCUN nom accessible : le nom de la ligne est un texte voisin, jamais relié à la commande
//           (VoiceOver sur iPhone annonce « interrupteur » sans dire lequel). Les choix eux-mêmes (« Clair », « Net »…) et les pastilles ont un nom.
//   PA-03 : le panneau n'a pas de rôle de fenêtre, le focus n'y entre pas à l'ouverture (la touche Tab ressort derrière le voile, dans la page), et les flèches ← → ne changent pas d'onglet (`role=tab`).
//           Même cause pour toutes les fenêtres de l'appli (`openModal`).
import { test, expect } from '../support/fixtures';
import * as P from './aide-parametres';

// [onglet, ligne]
const INTERRUPTEURS: Array<[string, string]> = [
  ['Affichage', 'Verre dépoli'], ['Affichage', "Nombre d'exercices par sous-dossier"], ['Métronome', "Suivre l'exercice ouvert"], ['Métronome', 'Bouée audio (essai)'], ['Métronome', 'Son de secours'],
  ['Sessions', 'Pause en arrière-plan'], ['Vidéos', 'Barres de réglage'], ['Avancé', "Garder l'écran allumé"],
];
const LISTES: Array<[string, string]> = [
  ['Métronome', 'Position'], ['Métronome', 'Son du clic'], ['Sessions', 'Durée par défaut'], ['Sessions', 'Petite fenêtre'], ['Sessions', 'Prévenir avant la fin'], ['Sessions', 'Son'],
  ['Vidéos', 'Volume de départ'], ['Données', 'Plafond de TrainHub'], ['Avancé', 'Départ du décompte'], ['Avancé', 'Pause automatique'], ['Avancé', 'Autre exercice en pause'],
];
const GROUPES: Array<[string, string]> = [
  ['Affichage', 'Apparence'], ['Affichage', 'Style du halo'], ['Affichage', 'Couleur du fond'], ['Affichage', 'Taille du texte des dossiers'], ['Affichage', "Densité de l'interface"], ['Affichage', 'Écran principal'],
  ['Affichage', 'Nom des notes'], ['Métronome', 'Taille'], ['Métronome', 'Pas des gros boutons'], ['Images', 'Dans les exercices'], ['Images', 'Dans les sessions'],
];

test.describe('Paramètres : accessibilité @parametres', () => {
  test('chaque interrupteur a pour nom accessible le nom de sa ligne', async ({ page, ouvrirAppli }) => {
    test.fail(true, 'PA-02 : interrupteurs sans nom accessible');
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    for (const [onglet, nom] of INTERRUPTEURS) {
      await P.ouvrirReglages(page, onglet);
      await expect(P.pageOuverte(page).getByRole('switch', { name: nom, exact: true }), `${onglet} › ${nom}`).toHaveCount(1);
    }
  });

  test('chaque liste déroulante a pour nom accessible le nom de sa ligne', async ({ page, ouvrirAppli }) => {
    test.fail(true, 'PA-02 : listes sans nom accessible');
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    for (const [onglet, nom] of LISTES) {
      await P.ouvrirReglages(page, onglet);
      await expect(P.pageOuverte(page).getByRole('combobox', { name: nom, exact: true }), `${onglet} › ${nom}`).toHaveCount(1);
    }
  });

  test('chaque groupe de choix a pour nom accessible le nom de sa ligne', async ({ page, ouvrirAppli }) => {
    test.fail(true, 'PA-02 : groupes de choix sans nom accessible');
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    for (const [onglet, nom] of GROUPES) {
      await P.ouvrirReglages(page, onglet);
      await expect(P.pageOuverte(page).getByRole('radiogroup', { name: nom, exact: true }), `${onglet} › ${nom}`).toHaveCount(1);
    }
  });

  test('constat : les choix eux-mêmes, les pastilles de couleur et les teintes ont un nom accessible', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page, 'Affichage');
    const sansNom = await P.pageOuverte(page).locator('[role=radio]').evaluateAll((l) => l.filter((e) => !(e.getAttribute('aria-label') || (e.textContent || '').trim())).length);
    expect(sansNom).toBe(0);
    await page.locator('.settings-scheme[data-scheme="mono"]').click();
    const sansNomTeinte = await P.pageOuverte(page).locator('.settings-hue').evaluateAll((l) => l.filter((e) => !e.getAttribute('aria-label')).length);
    expect(sansNomTeinte).toBe(0);
    await expect(P.ampoule(page)).toHaveAccessibleName('Raccourcis et astuces');
    await expect(P.boutonFermer(page)).toHaveAccessibleName('Fermer');
  });

  test('à l\'ouverture, le focus entre dans le panneau : Tab reste dans la fenêtre au lieu de ressortir dans la page', async ({ page, ouvrirAppli }) => {
    test.fail(true, 'PA-03 : pas de piège à focus dans le panneau Paramètres');
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page);
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => !!document.activeElement?.closest('.settings-panel')), `Tab n° ${i + 1}`).toBe(true);
    }
  });

  test('la fenêtre se déclare comme telle (role = dialog, avec un nom)', async ({ page, ouvrirAppli }) => {
    test.fail(true, 'PA-03 : le panneau n\'a pas de rôle de fenêtre');
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page);
    await expect(page.getByRole('dialog', { name: 'Paramètres' })).toBeVisible();
  });

  test('sur la rangée d\'onglets, → passe à l\'onglet suivant et ← au précédent', async ({ page, ouvrirAppli }) => {
    test.fail(true, 'PA-03 : les flèches ne changent pas d\'onglet');
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page, 'Affichage');
    await P.onglet(page, 'Affichage').focus();
    await page.keyboard.press('ArrowRight');
    await expect(P.onglet(page, 'Métronome')).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(P.onglet(page, 'Affichage')).toBeFocused();
  });

  test('constat : un onglet se choisit au clavier (Tab jusqu\'à lui, puis Entrée ou Espace)', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page, 'Affichage');
    await P.onglet(page, 'Images').focus();
    await page.keyboard.press('Enter');
    await expect(P.onglet(page, 'Images')).toHaveAttribute('aria-selected', 'true');
    await P.onglet(page, 'Avancé').focus();
    await page.keyboard.press('Space');
    await expect(P.onglet(page, 'Avancé')).toHaveAttribute('aria-selected', 'true');
  });

  test('constat : un interrupteur et un choix se commandent au clavier (Espace / Entrée sur le bouton)', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page, 'Affichage');
    await P.interrupteur(page, 'Verre dépoli').focus();
    await page.keyboard.press('Space');
    expect(await P.estAllume(P.interrupteur(page, 'Verre dépoli'))).toBe(true);
    await P.choix(page, 'Apparence', 'Clair').focus();
    await page.keyboard.press('Enter');
    await expect(P.choix(page, 'Apparence', 'Clair')).toHaveAttribute('aria-checked', 'true');
    await expect.poll(() => P.racine(page, 'data-theme')).toBe('light');
  });
});
