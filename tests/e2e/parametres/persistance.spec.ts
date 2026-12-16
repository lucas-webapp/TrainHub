// MODULE « parametres » — PRÉFÉRENCES PERSISTANTES : tout ce qu'on règle est retrouvé après un rechargement ; ce qui vit dans l'état (synchronisé) et ce qui vit sur l'appareil ne se mélangent pas ;
// un appareil neuf qui reçoit l'état d'un autre garde SES réglages d'appareil ; les valeurs abîmées retombent sur les valeurs de départ ; annuler (Ctrl+Z) et le panneau ouvert.
import { test, expect } from '../support/fixtures';
import * as P from './aide-parametres';

/** Tous les réglages du panneau, dans l'ordre des onglets, avec une valeur NON standard chacun. [onglet, ligne, type, valeur affichée, effet sur l'état / la mémoire]. */
const CHOIX = [
  ['Affichage', 'Apparence', 'segment', 'Clair'],
  ['Affichage', 'Style du halo', 'segment', 'Net'],
  ['Affichage', 'Taille du texte des dossiers', 'segment', 'Grande'],
  ['Affichage', "Densité de l'interface", 'segment', 'Spacieuse'],
  ['Affichage', 'Écran principal', 'segment', 'Horizontale (Finder)'],
  ['Affichage', 'Nom des notes', 'segment', 'Do Ré Mi'],
  ['Métronome', 'Taille', 'segment', 'Grande'],
  ['Métronome', 'Pas des gros boutons', 'segment', '±5'],
  ['Métronome', 'Position', 'liste', 'corner'],
  ['Sessions', 'Durée par défaut', 'liste', '15'],
  ['Sessions', 'Petite fenêtre', 'liste', 'window'],
  ['Sessions', 'Prévenir avant la fin', 'liste', '30'],
  ['Images', 'Dans les exercices', 'segment', 'Grande'],
  ['Images', 'Dans les sessions', 'segment', 'Moyenne'],
  ['Avancé', 'Départ du décompte', 'liste', '5'],
  ['Avancé', 'Pause automatique', 'liste', '30'],
  ['Avancé', 'Autre exercice en pause', 'liste', 'resume'],
] as const;
const INTERRUPTEURS = [
  ['Affichage', 'Verre dépoli'],
  ['Affichage', "Nombre d'exercices par sous-dossier"],   // allumé au départ : on l'éteint
  ['Métronome', "Suivre l'exercice ouvert"],               // allumé au départ : on l'éteint
  ['Sessions', 'Pause en arrière-plan'],
  ['Vidéos', 'Barres de réglage'],                        // allumé au départ : on l'éteint
  ['Avancé', "Garder l'écran allumé"],
] as const;

async function toutRegler(page: import('@playwright/test').Page) {
  for (const [onglet, nom, type, valeur] of CHOIX) {
    await P.ouvrirReglages(page, onglet);
    if (type === 'segment') await P.choix(page, nom, valeur).click(); else await P.liste(page, nom).selectOption(valeur);
  }
  for (const [onglet, nom] of INTERRUPTEURS) { await P.ouvrirReglages(page, onglet); await P.interrupteur(page, nom).click(); }
  await P.ouvrirReglages(page, 'Affichage');
  await P.pastille(page, 'Couleur du fond', 'Ambre').click();
  await page.locator('.settings-scheme[data-scheme="sobre"]').click();
}

test.describe('Paramètres : réglages retenus @parametres', () => {
  test('tous les réglages d\'un parcours complet sont retrouvés tels quels après rechargement, dans le panneau comme dans l\'appli @critique', async ({ page, ouvrirAppli }) => {
    await P.fauxVerrouEcran(page, true);
    await ouvrirAppli({ etat: P.etatChapitres(3) });
    await toutRegler(page);
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    for (const [onglet, nom, type, valeur] of CHOIX) {
      await P.ouvrirReglages(page, onglet);
      if (type === 'segment') await expect(P.choix(page, nom, valeur), `${onglet} › ${nom}`).toHaveAttribute('aria-checked', 'true');
      else await expect(P.liste(page, nom), `${onglet} › ${nom}`).toHaveValue(valeur);
    }
    const attendus: Record<string, boolean> = { 'Verre dépoli': true, "Nombre d'exercices par sous-dossier": false, "Suivre l'exercice ouvert": false, 'Pause en arrière-plan': true, 'Barres de réglage': false, "Garder l'écran allumé": true };
    for (const [onglet, nom] of INTERRUPTEURS) {
      await P.ouvrirReglages(page, onglet);
      expect(await P.estAllume(P.interrupteur(page, nom)), `${onglet} › ${nom}`).toBe(attendus[nom]);
    }
    await P.ouvrirReglages(page, 'Affichage');
    await expect(P.pastille(page, 'Couleur du fond', 'Ambre')).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('.settings-scheme[data-scheme="sobre"]')).toHaveAttribute('aria-checked', 'true');
    // Et l'appli les applique dès le chargement.
    expect(await P.racine(page, 'data-theme')).toBe('light');
    expect(await P.racine(page, 'data-halo')).toBe('net');
    expect(await P.racine(page, 'data-glass')).toBe('1');
    expect(await P.racine(page, 'data-glass-bg')).toBe('amber');
    await expect(page.locator('html')).toHaveClass(/density-spacious/);
    await expect(page.locator('#folder-container .folder-browser')).toHaveClass(/folder-browser-horizontal/);
  });

  test('où chaque réglage est rangé : l\'état synchronisé (réglages et préférences) d\'un côté, la mémoire de l\'appareil de l\'autre @critique', async ({ page, ouvrirAppli }) => {
    await P.fauxVerrouEcran(page, true);
    await ouvrirAppli({ etat: P.etatChapitres(3) });
    await toutRegler(page);
    await expect.poll(async () => (await P.prefsEnregistrees(page)) ?? {}).toMatchObject({ noteNames: 'solfege', tempoStep: 5, defaultMinutes: 15, miniMode: 'window', bellLeadSec: 30, freeStartSec: 5, freeIdleMin: 30, freeChangeInPause: 'resume', pauseOnHidden: true, metroFollowEx: false });
    expect(await P.apparenceEnregistree(page)).toMatchObject({ colorScheme: 'sobre', treeFontScale: 1.15, density: 'spacious', mainLayout: 'horizontal', treeCounts: false, metronomePosition: 'corner', metronomeSize: 'large' });
    // Réglages d'appareil : dans la mémoire du navigateur, JAMAIS dans l'état synchronisé.
    expect(await P.memoire(page, P.CLES.theme)).toBe('light');
    expect(await P.memoire(page, P.CLES.halo)).toBe('net');
    expect(await P.memoire(page, P.CLES.verre)).toBe('1');
    expect(await P.memoire(page, P.CLES.fondVerre)).toBe('amber');
    expect(await P.memoire(page, P.CLES.imageExercices)).toBe('large');
    expect(await P.memoire(page, P.CLES.imageSessions)).toBe('medium');
    expect(await P.memoire(page, P.CLES.ecranAllume)).toBe('1');
    expect(await P.memoire(page, 'trainhub.ytBars.v1')).toBe('0');
    const reglages = JSON.stringify((await P.lireEtat(page)).settings);
    for (const motCle of ['"theme"', '"halo"', '"glass"', 'imgSize', 'keepAwake', 'light']) expect(reglages, motCle).not.toContain(motCle);
  });

  test('un appareil neuf qui reçoit l\'état d\'un autre garde les réglages de l\'ÉTAT (couleurs, densité, durées…) mais retrouve ses propres réglages d\'appareil (thème, halo, verre, images) @critique', async ({ page, ouvrirAppli }) => {
    const etat: any = P.etatChapitres(3, {
      appearance: { colorScheme: 'pale', monoHue: 145, metronomePosition: 'top', metronomeSize: 'small', treeFontScale: 1.3, mainLayout: 'horizontal', treeCounts: false, density: 'compact' },
      prefs: { defaultMinutes: 20, bellLeadSec: 5, noteNames: 'solfege', tempoStep: 2 },
    });
    await ouvrirAppli({ etat });   // pas la moindre clé d'appareil posée
    await P.ouvrirReglages(page, 'Affichage');
    expect(await P.choisi(page, 'Taille du texte des dossiers')).toBe('Très grande');
    expect(await P.choisi(page, "Densité de l'interface")).toBe('Compacte');
    expect(await P.choisi(page, 'Écran principal')).toBe('Horizontale (Finder)');
    expect(await P.choisi(page, 'Nom des notes')).toBe('Do Ré Mi');
    await expect(page.locator('.settings-scheme[data-scheme="pale"]')).toHaveAttribute('aria-checked', 'true');
    expect(await P.estAllume(P.interrupteur(page, "Nombre d'exercices par sous-dossier"))).toBe(false);
    // …mais les réglages d'appareil sont ceux d'une installation neuve.
    expect(await P.choisi(page, 'Apparence')).toBe('Sombre');
    expect(await P.choisi(page, 'Style du halo')).toBe('Diffus');
    expect(await P.estAllume(P.interrupteur(page, 'Verre dépoli'))).toBe(false);
    await P.ouvrirReglages(page, 'Sessions');
    await expect(P.liste(page, 'Durée par défaut')).toHaveValue('20');
    await expect(P.liste(page, 'Prévenir avant la fin')).toHaveValue('5');
    await P.ouvrirReglages(page, 'Métronome');
    await expect(P.liste(page, 'Position')).toHaveValue('top');
    expect(await P.choisi(page, 'Pas des gros boutons')).toBe('±2');
    await P.ouvrirReglages(page, 'Images');
    expect(await P.choisi(page, 'Dans les exercices')).toBe('Moyenne');
  });

  test('changer un réglage de l\'ÉTAT rend l\'état plus récent (pour la synchro) ; un réglage d\'APPAREIL n\'y touche pas @critique', async ({ page, ouvrirAppli }) => {
    const etat: any = P.etatChapitres(2);
    etat.updatedAt = 1_000;
    await ouvrirAppli({ etat });
    await P.ouvrirReglages(page, 'Affichage');
    await P.choix(page, 'Apparence', 'Clair').click();
    await P.choix(page, 'Style du halo', 'Aucun').click();
    await P.interrupteur(page, 'Verre dépoli').click();
    await P.choix(page, 'Apparence', 'Sombre').click();
    expect(await P.dateEtat(page)).toBe(1_000);   // aucun réglage d'appareil ne compte comme une modification de données
    await P.choix(page, "Densité de l'interface", 'Compacte').click();
    await expect.poll(() => P.dateEtat(page)).toBeGreaterThan(1_000);
  });

  test('les valeurs d\'appareil abîmées (JSON illisible, valeur inconnue, vide) retombent sur le départ sans erreur dans la console @critique', async ({ page, ouvrirAppli }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrirAppli({
      etat: P.etatFiche(['Alpha']),
      reglages: { [P.CLES.theme]: '{pas du json', [P.CLES.halo]: '', [P.CLES.verre]: 'peut-être', [P.CLES.fondVerre]: '42', [P.CLES.imageExercices]: 'null', [P.CLES.imageSessions]: '[]', [P.CLES.sonAlerte]: '{}', [P.CLES.ordreOnglets]: '[[[', [P.CLES.tailles]: 'nul', [P.CLES.positions]: '"x"' },
    });
    await P.ouvrirReglages(page, 'Affichage');
    expect(await P.choisi(page, 'Apparence')).toBe('Sombre');
    expect(await P.choisi(page, 'Style du halo')).toBe('Diffus');
    expect(await P.estAllume(P.interrupteur(page, 'Verre dépoli'))).toBe(false);   // « peut-être » n'est pas « 1 »
    await expect(P.pastille(page, 'Couleur du fond', 'Aurore')).toHaveAttribute('aria-checked', 'true');
    await P.ouvrirReglages(page, 'Images');
    expect(await P.choisi(page, 'Dans les exercices')).toBe('Moyenne');
    expect(await P.choisi(page, 'Dans les sessions')).toBe('Petite');
    expect(await P.panneau(page).getByRole('tab').allInnerTexts()).toEqual([...P.ONGLETS]);
    expect(erreurs).toEqual([]);
  });

  test('rouvrir le panneau plusieurs fois ne multiplie ni les fenêtres ni les écouteurs : un clic sur un choix n\'écrit qu\'une fois', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatChapitres(2) });
    for (let i = 0; i < 4; i++) { await P.ouvrirReglages(page, 'Affichage'); await P.fermerReglages(page); }
    await P.ouvrirReglages(page, 'Affichage');
    await expect(P.panneau(page)).toHaveCount(1);
    await P.choix(page, "Densité de l'interface", 'Spacieuse').click();
    await expect(page.locator('html')).toHaveClass(/density-spacious/);
    await expect.poll(async () => (await P.apparenceEnregistree(page)).density).toBe('spacious');
  });
});

test.describe('Paramètres : annuler (Ctrl + Z) avec le panneau ouvert @parametres @ordinateur', () => {
  test('annuler un réglage de l\'état met la page à jour ET le panneau affiche la valeur rétablie', async ({ page, ouvrirAppli }) => {
    test.fail(true, 'PA-01 : après Ctrl+Z le panneau Paramètres garde l\'ancien choix coché alors que le réglage est revenu en arrière');
    await ouvrirAppli({ etat: P.etatChapitres(2) });
    await P.ouvrirReglages(page, 'Affichage');
    await P.choix(page, "Densité de l'interface", 'Compacte').click();
    await expect(page.locator('html')).toHaveClass(/density-compact/);
    await page.keyboard.press('Control+z');
    await expect(page.locator('html')).toHaveClass(/density-comfortable/);   // la page, elle, est revenue en arrière
    await expect(P.choix(page, "Densité de l'interface", 'Confortable')).toHaveAttribute('aria-checked', 'true');
    await expect(P.choix(page, "Densité de l'interface", 'Compacte')).toHaveAttribute('aria-checked', 'false');
  });

  test('annuler une préférence (liste déroulante) : la liste affiche la valeur rétablie', async ({ page, ouvrirAppli }) => {
    test.fail(true, 'PA-01 : après Ctrl+Z le panneau Paramètres garde l\'ancien choix coché alors que le réglage est revenu en arrière');
    await ouvrirAppli({ etat: P.etatChapitres(2) });
    await P.ouvrirReglages(page, 'Sessions');
    await P.liste(page, 'Durée par défaut').selectOption('30');
    await expect.poll(async () => (await P.prefsEnregistrees(page)).defaultMinutes).toBe(30);
    await page.keyboard.press('Control+z');
    await expect.poll(async () => (await P.prefsEnregistrees(page)).defaultMinutes).toBe(5);
    await expect(P.liste(page, 'Durée par défaut')).toHaveValue('5');
  });

  test('constat : annuler défait bien le réglage dans les données (état enregistré et page), et le rétablir le remet', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatChapitres(2) });
    await P.ouvrirReglages(page, 'Affichage');
    await P.choix(page, "Densité de l'interface", 'Compacte').click();
    await expect.poll(async () => (await P.apparenceEnregistree(page)).density).toBe('compact');
    await page.keyboard.press('Control+z');
    await expect.poll(async () => (await P.apparenceEnregistree(page)).density).toBe('comfortable');
    await page.keyboard.press('Control+y');
    await expect.poll(async () => (await P.apparenceEnregistree(page)).density).toBe('compact');
    await expect(page.locator('html')).toHaveClass(/density-compact/);
  });

  test('annuler ne touche pas aux réglages d\'appareil (thème, halo, verre) : ils ne font pas partie de l\'historique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatChapitres(2) });
    await P.ouvrirReglages(page, 'Affichage');
    await P.choix(page, 'Apparence', 'Clair').click();
    await P.choix(page, 'Style du halo', 'Net').click();
    await page.keyboard.press('Control+z');
    expect(await P.racine(page, 'data-theme')).toBe('light');
    expect(await P.racine(page, 'data-halo')).toBe('net');
    expect(await P.memoire(page, P.CLES.theme)).toBe('light');
  });
});
