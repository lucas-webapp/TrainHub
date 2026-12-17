// MODULE « robustesse » — ÉTATS VIDES. Observé en boîte noire (playwright-cli, 17/12/2026) : un espace sans chapitre dit « Crée ton premier chapitre ci-dessus. » ; un chapitre ou un dossier sans rien
// n'affiche que « ＋ Note » et le champ d'ajout ; Favoris et Archivés expliquent comment remplir la liste ; « Session guidée » dit « Aucune session pour l'instant. », l'Historique « Aucune session enregistrée
// pour l'instant. », une session neuve « Aucun exercice pour l'instant… » ; « Libre » invite à ouvrir un exercice. À chaque fois : aucune exception dans la page, et l'appli reste utilisable (on y ajoute la première chose).
// (Corbeille vide, statistiques sans séance, mémoire vide au premier lancement : modules `donnees` et `statistiques`.)
import { test, expect } from '../support/fixtures';
import { etatBibliotheque, ajouterExercice, entreeArchives, entreeFavoris, ouvrirChapitre, sousDossiers, titresVue } from '../bibliotheque/aide-bibliotheque';
import { ouvrirSessions, nouvelleSession, lignesSessions } from '../session/aide-session';
import { attendreTitres, titresEnregistres } from '../donnees/aide-donnees';
import { creerChapitre, figerHorloge, surveillerErreurs } from './aide-robustesse';

test.beforeEach(async ({ page }) => { await figerHorloge(page); });   // jamais l'heure réelle

test.describe('Robustesse : états vides @robustesse', () => {
  test('un chapitre sans exercice ni dossier ne montre rien à lister ; le premier exercice s\'y ajoute et reste après rechargement @critique', async ({ page, ouvrirAppli }) => {
    const erreurs = surveillerErreurs(page);
    await ouvrirAppli({ accueil: 'jamais', etat: etatBibliotheque([{ nom: 'Basse', chapitres: [{ nom: 'Rien' }] }]) });
    await ouvrirChapitre(page, 'Rien');
    expect(await titresVue(page)).toEqual([]);
    await expect(sousDossiers(page)).toHaveCount(0);
    await ajouterExercice(page, 'Premier');
    await attendreTitres(page, ['Premier']);
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    expect(await titresEnregistres(page)).toEqual(['Premier']);
    expect(erreurs.liste).toEqual([]);
  });

  test('un dossier vide dans un chapitre vide : on peut y entrer, y ajouter un exercice, et la liste du chapitre reste vide @critique', async ({ page, ouvrirAppli }) => {
    const erreurs = surveillerErreurs(page);
    await ouvrirAppli({ accueil: 'jamais', etat: etatBibliotheque([{ nom: 'Basse', chapitres: [{ nom: 'Technique', dossiers: [{ nom: 'Vide' }] }] }]) });
    await ouvrirChapitre(page, 'Technique');
    expect(await titresVue(page)).toEqual([]);
    await expect(sousDossiers(page)).toHaveText(['Vide']);
    await sousDossiers(page).first().click();
    expect(await titresVue(page)).toEqual([]);
    await ajouterExercice(page, 'Dans le dossier');
    await attendreTitres(page, ['Dans le dossier']);
    expect(erreurs.liste).toEqual([]);
  });

  test('un espace sans aucun chapitre le dit ; le premier chapitre créé fait disparaître le message @critique', async ({ page, ouvrirAppli }) => {
    const erreurs = surveillerErreurs(page);
    await ouvrirAppli({ accueil: 'jamais', etat: etatBibliotheque([{ nom: 'Basse', chapitres: [] }]) });
    await expect(page.getByText('Crée ton premier chapitre ci-dessus.')).toBeVisible();
    await creerChapitre(page, 'Premier chapitre');
    await expect(page.getByText('Crée ton premier chapitre ci-dessus.')).toBeHidden();
    await ouvrirChapitre(page, 'Premier chapitre');
    await ajouterExercice(page, 'Gamme');
    await attendreTitres(page, ['Gamme']);
    expect(erreurs.liste).toEqual([]);
  });

  test('Favoris et Archivés vides expliquent comment les remplir (chacun à sa façon, sans erreur)', async ({ page, ouvrirAppli }) => {
    const erreurs = surveillerErreurs(page);
    await ouvrirAppli({ accueil: 'jamais', etat: etatBibliotheque([{ nom: 'Basse', chapitres: [{ nom: 'Technique' }] }]) });
    await entreeFavoris(page).click();
    await expect(page.getByText(/Aucun favori pour l'instant\. Marque un exercice en favori depuis son menu/)).toBeVisible();
    await entreeArchives(page).click();
    await expect(page.getByText(/Aucun exercice archivé pour l'instant\. Range-en un depuis son menu/)).toBeVisible();
    expect(erreurs.liste).toEqual([]);
  });

  test('la recherche dans une bibliothèque vide ne trouve rien, sans erreur, et se referme sur la liste du chapitre', async ({ page, ouvrirAppli }) => {
    const erreurs = surveillerErreurs(page);
    await ouvrirAppli({ accueil: 'jamais', etat: etatBibliotheque([{ nom: 'Basse', chapitres: [{ nom: 'Technique' }] }]) });
    await ouvrirChapitre(page, 'Technique');
    await page.getByRole('button', { name: 'Rechercher un exercice' }).click();
    const champ = page.getByRole('searchbox', { name: 'Rechercher un exercice' });
    await champ.fill('gamme');
    await expect.poll(() => titresVue(page)).toEqual([]);
    await page.getByRole('button', { name: 'Fermer la recherche' }).click();
    await expect(champ).toBeHidden();
    await ajouterExercice(page, 'Gamme');
    await attendreTitres(page, ['Gamme']);
    expect(erreurs.liste).toEqual([]);
  });

  test('« Session guidée » sans session, Historique vide, session neuve sans exercice : trois messages, et le choix d\'exercices s\'ouvre vide (0 exercice) @critique', async ({ page, ouvrirAppli }) => {
    const erreurs = surveillerErreurs(page);
    await ouvrirAppli({ accueil: 'jamais', etat: etatBibliotheque([{ nom: 'Basse', chapitres: [{ nom: 'Technique' }] }]) });
    await ouvrirSessions(page);
    await expect(page.getByText('Aucune session pour l\'instant.')).toBeVisible();
    await expect(lignesSessions(page)).toHaveCount(0);
    await page.getByRole('button', { name: /^Historique/ }).click();
    const historique = page.locator('.gs-history-panel');
    await expect(historique).toContainText('Aucune session enregistrée pour l\'instant.');
    await historique.getByRole('button', { name: 'Fermer' }).click();
    await expect(historique).toBeHidden();
    await nouvelleSession(page).click();
    await expect(page.getByText('Aucun exercice pour l\'instant : ajoute le premier avec le bouton ci-dessous.')).toBeVisible();
    await page.getByRole('button', { name: '+ Ajouter un exercice' }).click();
    await expect(page.getByRole('tab', { name: /^Exercices \(0\)/ })).toBeVisible();
    await expect(page.getByText('Clique sur des exercices : ils s\'ajoutent ici, dans l\'ordre.')).toBeVisible();
    expect(erreurs.liste).toEqual([]);
  });

  test('« Libre » sans exercice ouvert invite à en ouvrir un, sans erreur', async ({ page, ouvrirAppli }) => {
    const erreurs = surveillerErreurs(page);
    await ouvrirAppli({ accueil: 'jamais', etat: etatBibliotheque([{ nom: 'Basse', chapitres: [{ nom: 'Technique' }] }]) });
    await page.getByRole('button', { name: 'Entraînement libre' }).click();
    await expect(page.getByText('Ouvre un exercice : le décompte démarre après 10 s.')).toBeVisible();
    expect(erreurs.liste).toEqual([]);
  });
});
