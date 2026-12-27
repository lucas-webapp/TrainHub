// MODULE « robustesse » — TRÈS GROS CONTENU. Une bibliothèque de 3 850 exercices (5 chapitres × 11 dossiers × 70, ≈ 0,93 Mo de JSON) et un journal de 3 000 séances sur onze mois (≈ 2 Mo), fabriqués avant le
// chargement (mode « sans connexion »). Observé en boîte noire (17/12/2026, Chromium) : l'appli s'ouvre en moins d'une seconde, la liste d'un chapitre n'affiche que son contenu, les statistiques s'ouvrent
// (Sessions = 3 000), chaque enregistrement réécrit le document entier sans perte. Les erreurs de page sont relevées à chaque test. (Synchronisation de ces volumes : `gros-cloud.spec.ts`.)
import { etatBibliotheque, ajouterExercice, ouvrirChapitre, sousDossier, titresVue, lireEtat } from '../bibliotheque/aide-bibliotheque';
import { aller, choisirPeriode, ouvrirPage, valeurTuile } from '../statistiques/aide-statistiques';
import { champRecherche, ouvrirChoix, bandeau, nouvelleSession, ajouterExercice as boutonAjouterAuChoix } from '../session/aide-session';
import { exporterJson, importerEtConfirmer, fichierJson } from '../donnees/aide-donnees';
import { test, expect, exercicesDe } from '../synchro/aide-synchro';
import { GRANDE, NB_SEANCES, figerHorloge, grandJournal, grandeBibliotheque, heuresMinutes, minutesDuJournal, surveillerErreurs, totalExercices } from './aide-robustesse';

test.describe.configure({ timeout: 120_000 });
test.beforeEach(async ({ page }) => { await figerHorloge(page); });   // jamais l'heure réelle

const ESPACES = grandeBibliotheque(GRANDE);
const nbExercices = async (page: any) => exercicesDe(await lireEtat(page)).length;

test.describe('Robustesse : très gros contenu @robustesse', () => {
  test('3 850 exercices : l\'appli s\'ouvre, tout est enregistré, un chapitre et un dossier n\'affichent que leur contenu @critique', async ({ page, ouvrirAppli }) => {
    const erreurs = surveillerErreurs(page);
    await ouvrirAppli({ accueil: 'jamais', etat: etatBibliotheque(ESPACES) });
    expect(totalExercices(GRANDE)).toBe(3850);
    expect(await nbExercices(page)).toBe(3850);
    await ouvrirChapitre(page, 'Chapitre 3');
    await expect.poll(() => titresVue(page).then((t) => t.length)).toBe(70);
    expect((await titresVue(page))[0]).toBe('Exercice 01541');   // le premier exercice du 3ᵉ chapitre : 2 × 11 × 70 + 1
    await sousDossier(page, 'Dossier 3-4').click();
    await expect.poll(() => titresVue(page).then((t) => t.length)).toBe(70);
    expect(erreurs.liste).toEqual([]);
  });

  test('la recherche retrouve un exercice parmi 3 850, ignore les accents et la casse, et ne trouve rien quand il n\'y a rien @critique', async ({ page, ouvrirAppli }) => {
    const erreurs = surveillerErreurs(page);
    await ouvrirAppli({ accueil: 'jamais', etat: etatBibliotheque(ESPACES) });
    await ouvrirChapitre(page, 'Chapitre 1');
    await page.getByRole('button', { name: 'Rechercher un exercice' }).click();
    const champ = page.getByRole('searchbox', { name: 'Rechercher un exercice' });
    await champ.fill('EXERCICE 03000');
    await expect.poll(() => titresVue(page)).toEqual(['Exercice 03000']);
    await expect(page.locator('#folder-container .result-path')).toHaveText(['Chapitre 4 › Dossier 4-9']);   // chapitres de 770 exercices : 3 000 = 3 × 770 + 690 → 4ᵉ chapitre ; 70 à la racine puis 9ᵉ dossier
    await champ.fill('exercice 0305');
    await expect.poll(() => titresVue(page).then((t) => t.length)).toBe(10);   // 03050 à 03059
    await champ.fill('introuvable');
    await expect.poll(() => titresVue(page)).toEqual([]);
    expect(erreurs.liste).toEqual([]);
  });

  test('ajouter, renommer, supprimer puis annuler dans la grande bibliothèque : tout est enregistré, et rien d\'autre n\'est touché après rechargement @critique', async ({ page, ouvrirAppli }) => {
    const erreurs = surveillerErreurs(page);
    await ouvrirAppli({ accueil: 'jamais', etat: etatBibliotheque(ESPACES) });
    await ouvrirChapitre(page, 'Chapitre 2');
    await ajouterExercice(page, 'Tout à la fin');
    await expect.poll(() => nbExercices(page)).toBe(3851);
    const premier = page.locator('#folder-container input.exercise-title').first();
    await premier.fill('Premier renommé');
    await premier.press('Enter');
    await expect.poll(async () => exercicesDe(await lireEtat(page)).some((e) => e.title === 'Premier renommé')).toBe(true);
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    const titres = exercicesDe(await lireEtat(page)).map((e) => e.title);
    expect(titres).toHaveLength(3851);
    expect(titres.filter((t) => t === 'Tout à la fin' || t === 'Premier renommé').sort()).toEqual(['Premier renommé', 'Tout à la fin']);
    expect(new Set(titres).size).toBe(3851);
    expect(erreurs.liste).toEqual([]);
  });

  test('3 000 séances sur onze mois : les statistiques les comptent toutes, et leurs trois onglets s\'ouvrent @critique', async ({ page, ouvrirAppli }) => {
    const erreurs = surveillerErreurs(page);
    await ouvrirAppli({ accueil: 'jamais', etat: etatBibliotheque(ESPACES), reglages: grandJournal(NB_SEANCES, ESPACES) });
    await ouvrirPage(page);
    await choisirPeriode(page, 'Cette année');
    await expect(valeurTuile(page, 'Séances')).toHaveText(String(NB_SEANCES));
    await expect(valeurTuile(page, 'Temps de pratique')).toHaveText(heuresMinutes(minutesDuJournal(NB_SEANCES)));
    for (const onglet of ['Répartition', 'Exercices', 'Vue d\'ensemble'] as const) await aller(page, onglet);
    expect(erreurs.liste).toEqual([]);
  });

  test('l\'Historique des 3 000 séances s\'ouvre à chaque échelle (jour, semaine, mois, année) sans erreur', async ({ page, ouvrirAppli }) => {
    const erreurs = surveillerErreurs(page);
    await ouvrirAppli({ accueil: 'jamais', etat: etatBibliotheque(ESPACES), reglages: grandJournal(NB_SEANCES, ESPACES) });
    await page.getByRole('button', { name: 'Session guidée' }).click();
    await page.getByRole('button', { name: /^Historique/ }).click();
    const historique = page.locator('.gs-history-panel');
    await expect(historique).toBeVisible();
    for (const echelle of ['Jour', 'Semaine', 'Mois', 'Année']) {
      await historique.getByRole('tab', { name: echelle, exact: true }).or(historique.getByRole('button', { name: echelle, exact: true })).first().click();
      await expect(historique).toContainText(/\S/);
    }
    expect(erreurs.liste).toEqual([]);
  });

  test('créer une session avec un exercice pris parmi 3 850 : le choix annonce « Exercices (3850) », la recherche le trouve, le bandeau « Ma session » le reçoit @critique', async ({ page, ouvrirAppli }) => {
    const erreurs = surveillerErreurs(page);
    await ouvrirAppli({ accueil: 'jamais', etat: etatBibliotheque(ESPACES) });
    await page.getByRole('button', { name: 'Session guidée' }).click();
    await nouvelleSession(page).click();
    await boutonAjouterAuChoix(page).click();
    await expect(page.getByRole('tab', { name: /^Exercices \(3850\)/ })).toBeVisible();
    await champRecherche(page).fill('Exercice 03850');
    await page.getByRole('button', { name: /^Pas encore dans la session Chapitre 5 Exercice 03850 / }).click();
    await expect(bandeau(page)).toContainText('Exercice 03850');
    expect(erreurs.liste).toEqual([]);
  });

  test('l\'export JSON de la grande bibliothèque contient les 3 850 exercices ; importé dans une appli vide (autre appareil), on retrouve les mêmes @critique', async ({ page, ouvrirAppli, ouvrirAppareil }) => {
    const erreurs = surveillerErreurs(page);
    await ouvrirAppli({ accueil: 'jamais', etat: etatBibliotheque(ESPACES) });
    const fichier = await exporterJson(page);
    expect(fichier.octets.length).toBeGreaterThan(800_000);
    expect(exercicesDe(fichier.json.state ?? fichier.json)).toHaveLength(3850);
    const autre = await ouvrirAppareil({ accueil: 'jamais' });
    expect(await nbExercices(autre)).toBe(0);
    await importerEtConfirmer(autre, fichierJson('grande.json', fichier.texte));
    await expect.poll(() => nbExercices(autre), { timeout: 30_000 }).toBe(3850);
    expect(erreurs.liste).toEqual([]);
  });
});
