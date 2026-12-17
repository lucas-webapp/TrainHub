// MODULE « donnees » — STOCKAGE : Paramètres › Données › « Espace de stockage » (chiffres CALCULÉS d'après les données de l'appareil : l'estimation de ce que le compte occuperait, plafond de TrainHub, alertes
// du document principal) et « Fichiers de l'application » (liste des fichiers, images et captures avec taille, exercice, présence sur l'appareil ; libérer / supprimer). Observé en boîte noire (16/12/2026).
// Le moteur de synchronisation cloud n'est PAS éprouvé ici : les pièces jointes marquées « dans le compte » (`cloud: true`) ne sont que des métadonnées posées par le test, sans connexion.
import { test, expect } from '../support/fixtures';
import * as D from './aide-donnees';

test.beforeEach(async ({ page }) => { await D.figerHorloge(page); });   // jamais l'heure réelle : voir `MIDI`

const MO = 1024 * 1024;
const exerciceAvec = (titre: string, extra: Record<string, unknown>) => ({ titre, extra });

test.describe('Données : espace de stockage @donnees', () => {
  test('avec peu de données : total minuscule, lignes à zéro, plafond de 800 Mo, aucune alerte @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']) });
    await D.ouvrirDonnees(page);
    const carte = D.carteStockage(page);
    await expect(carte.locator('.settings-storage-sum')).toHaveText(/^\d+ (o|Ko) sur 1,00 Go gratuits \(< 0,1 %\)$/);
    await expect(carte).toContainText('Trait : plafond de TrainHub (800 Mo). Au-delà, les nouveaux fichiers restent sur l\'appareil où ils sont ajoutés.');
    await expect(D.tailleLigne(D.ligneStockage(page, 'Exercices, sessions, réglages'))).toHaveText(/^\d+ (o|Ko)$/);
    await expect(D.ligneStockage(page, 'Journal des séances')).toContainText('0 o');
    await expect(D.ligneStockage(page, 'Images (0)')).toContainText('0 o');
    await expect(D.ligneStockage(page, 'Audio (0)')).toContainText('0 o');
    await expect(D.ligneStockage(page, 'PDF et autres fichiers (0)')).toContainText('0 o');
    await expect(D.ligneStockage(page, 'Corbeille')).toHaveCount(0);
    await expect(carte.locator('.settings-storage-sub')).toHaveCount(0);
    await expect(carte.locator('.settings-field-hint').filter({ hasText: 'Document principal' })).toHaveText(/^Document principal : \d+ (o|Ko) sur 1,0 Mo au plus\.$/);
    await expect(carte.locator('.settings-storage-bar')).not.toHaveClass(/\b(warn|over)\b/);
    await expect(carte.locator('.settings-storage-alert')).toHaveCount(0);
    await expect(D.ligneStockage(page, 'Sur cet appareil')).toBeVisible();
  });

  test('les images, l\'audio et les autres fichiers « dans le compte » sont comptés à part, la corbeille aussi ; les plus lourds sont listés @critique', async ({ page, ouvrirAppli }) => {
    const etat = D.etatDonnees([
      exerciceAvec('Gamme', { files: [D.meta('fa', 'boucle.mp3', 'audio/mpeg', 2_500_000, { cloud: true, chunks: 4 }), D.meta('fb', 'partition.pdf', 'application/pdf', 1_000_000, { cloud: true, chunks: 2 })] }),
      exerciceAvec('Arpèges', { images: [D.meta('ia', 'capture.png', 'image/png', 90_000, { cloud: true })] }),
    ], { trash: [D.entreeExercice('Vieux', 0, {}, { files: [D.meta('fz', 'vieux.mp3', 'audio/mpeg', 1000, { cloud: true })] })] });
    await ouvrirAppli({ accueil: 'jamais', etat });
    await D.ouvrirDonnees(page);
    // images : base64 (+33 %) + 300 o de frais ; fichiers : octets + 300 o par morceau de 800 Kio
    await expect(D.ligneStockage(page, 'Images (1)')).toContainText(D.taille(Math.ceil(90_000 / 3) * 4 + 300));
    await expect(D.ligneStockage(page, 'Audio (1)')).toContainText(D.taille(2_500_000 + 4 * 300));
    await expect(D.ligneStockage(page, 'PDF et autres fichiers (1)')).toContainText(D.taille(1_000_000 + 2 * 300));
    await expect(D.ligneStockage(page, 'Corbeille (fichiers et images) (1)')).toContainText(D.taille(1000 + 300));
    const lourds = D.carteStockage(page).locator('.settings-storage-sub').locator('xpath=following-sibling::div[1]').locator('.settings-storage-row');
    await expect(lourds.locator('.settings-storage-name')).toHaveText(['boucle.mp3 · Gamme', 'partition.pdf · Gamme', 'vieux.mp3 · corbeille']);
    await expect(D.carteStockage(page).locator('.settings-storage-sub')).toHaveText('Fichiers les plus lourds');
    // le total additionne tout : au moins la somme des fichiers
    const somme = (Math.ceil(90_000 / 3) * 4 + 300) + (2_500_000 + 1200) + (1_000_000 + 600) + 1300;
    await expect(D.carteStockage(page).locator('.settings-storage-sum')).toContainText(`${D.taille(somme).split(' ')[0]}`);
  });

  test('les fichiers pas encore dans le compte sont comptés ; ceux de plus de 30 Mo ne partiront jamais ; sans connexion on le dit @critique', async ({ page, ouvrirAppli }) => {
    const etat = D.etatDonnees([exerciceAvec('Gamme', { files: [D.meta('f1', 'petit.mp3', 'audio/mpeg', 5000), D.meta('f2', 'enorme.mp3', 'audio/mpeg', 40 * MO)], images: [D.meta('i1', 'image.png', 'image/png', 4000)] })]);
    await ouvrirAppli({ accueil: 'jamais', etat });
    await D.ouvrirDonnees(page);
    await expect(D.carteStockage(page).locator('.settings-storage-alert')).toHaveText('2 fichiers pas encore dans le cloud (dont 1 de plus de 30 Mo, jamais envoyé) — connectez-vous pour les envoyer.');
    await expect(D.ligneStockage(page, 'Audio (0)')).toBeVisible();   // rien n'est « dans le compte »
    await expect(D.carteStockage(page).getByRole('button', { name: /Envoyer maintenant/ })).toHaveCount(0);   // pas connecté : pas d'envoi à proposer
  });

  test('un seul fichier en attente : le message s\'écrit au singulier', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees([exerciceAvec('Gamme', { files: [D.meta('f1', 'petit.mp3', 'audio/mpeg', 5000)] })]) });
    await D.ouvrirDonnees(page);
    await expect(D.carteStockage(page).locator('.settings-storage-alert')).toHaveText('1 fichier pas encore dans le cloud — connectez-vous pour les envoyer.');
  });

  test('le journal des séances est compté d\'après sa taille réelle', async ({ page, ouvrirAppli }) => {
    const mois = D.moisJournal('2026-11', Array.from({ length: 60 }, (_, i) => D.seance(`r${i}`, new Date('2026-11-03T18:00:00+01:00').getTime() + i * 3_600_000)));
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']), reglages: mois });
    await D.ouvrirDonnees(page);
    const attendu = D.octetsUtf8(mois['trainhub.log.2026-11']);
    await expect(D.ligneStockage(page, 'Journal des séances')).toContainText(D.taille(attendu));
  });

  test('le document principal approche de la limite d\'1 Mio de Firestore : « à surveiller » puis « presque plein » @critique', async ({ page, ouvrirAppli }) => {
    const gros = (n: number) => D.etatDonnees([{ titre: 'Gamme', extra: { notes: 'a'.repeat(n) } }]);
    await ouvrirAppli({ accueil: 'jamais', etat: gros(100_000) });
    await D.ouvrirDonnees(page);
    await expect(D.ligneStockage(page, 'Exercices, sessions, réglages')).not.toHaveClass(/\b(warn|bad)\b/);
    await expect(D.carteStockage(page)).not.toContainText('à surveiller');
    await page.evaluate((s) => localStorage.setItem('trainhub.v1', s), JSON.stringify(gros(800_000)));
    await page.reload();
    await D.ouvrirDonnees(page);
    await expect(D.ligneStockage(page, 'Exercices, sessions, réglages')).toHaveClass(/\bwarn\b/);
    await expect(D.carteStockage(page).locator('.settings-field-hint').filter({ hasText: 'Document principal' })).toContainText(/ — à surveiller\.$/);
    await page.evaluate((s) => localStorage.setItem('trainhub.v1', s), JSON.stringify(gros(950_000)));
    await page.reload();
    await D.ouvrirDonnees(page);
    await expect(D.ligneStockage(page, 'Exercices, sessions, réglages')).toHaveClass(/\bbad\b/);
    await expect(D.carteStockage(page).locator('.settings-field-hint').filter({ hasText: 'Document principal' })).toContainText('presque plein : au-delà, la synchro échoue (videz la corbeille, allégez les notes).');
    await expect(D.carteStockage(page).locator('.settings-storage-alert')).toHaveCount(1);
  });

  test('« Plafond de TrainHub » : quatre choix, retenu dans les réglages, repris au rechargement, et le trait de la jauge suit @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']) });
    await D.ouvrirDonnees(page);
    const plafond = page.locator('.settings-field').filter({ hasText: 'Plafond de TrainHub' }).locator('select');
    await expect(plafond.locator('option')).toHaveText(['250 Mo', '500 Mo', '800 Mo (conseillé)', '1 Go (limite complète)']);
    await expect(plafond).toHaveValue('800');
    await plafond.selectOption('250');
    await expect(D.carteStockage(page)).toContainText('plafond de TrainHub (250 Mo)');
    await expect(D.carteStockage(page).locator('.settings-storage-tick')).toHaveAttribute('title', 'Plafond de TrainHub : 250 Mo');
    await expect.poll(async () => (await D.lireEtat(page)).settings.prefs.cloudBudgetMB).toBe(250);
    await page.reload();
    await D.ouvrirDonnees(page);
    await expect(page.locator('.settings-field').filter({ hasText: 'Plafond de TrainHub' }).locator('select')).toHaveValue('250');
    await expect(D.carteStockage(page)).toContainText('plafond de TrainHub (250 Mo)');
  });

  test('la jauge passe à « warn » à 80 % du plafond et à « over » au-delà', async ({ page, ouvrirAppli }) => {
    const avecImage = (taille: number) => D.etatDonnees([exerciceAvec('Gamme', { images: [D.meta('i1', 'grosse.png', 'image/png', taille, { cloud: true })] })], { prefs: { cloudBudgetMB: 250 } });
    await ouvrirAppli({ accueil: 'jamais', etat: avecImage(1000) });
    await D.ouvrirDonnees(page);
    await expect(D.carteStockage(page).locator('.settings-storage-bar')).not.toHaveClass(/\b(warn|over)\b/);
    for (const [taille, classe] of [[160 * MO, 'warn'], [200 * MO, 'over']] as const) {   // base64 : ×4/3 → 213 Mo (85 % de 250) puis 267 Mo (> 250)
      await page.evaluate((s) => localStorage.setItem('trainhub.v1', s), JSON.stringify(avecImage(taille)));
      await page.reload();
      await D.ouvrirDonnees(page);
      await expect(D.carteStockage(page).locator('.settings-storage-bar')).toHaveClass(new RegExp(`\\b${classe}\\b`));
    }
  });

  test('« Sur cet appareil » affiche l\'espace estimé par le navigateur (ou un tiret quand il ne sait pas)', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']) });
    await D.ouvrirDonnees(page);
    await expect(D.tailleLigne(D.ligneStockage(page, 'Sur cet appareil'))).toHaveText(/^(\d+ (o|Ko)|\d+(,\d)? Mo|\d,\d\d Go|—)$/);
  });
});

test.describe('Données : fichiers de l\'application @donnees', () => {
  const etat = () => D.etatDonnees([
    exerciceAvec('Gamme', { files: [D.meta('fa', 'boucle.mp3', 'audio/mpeg', 2_500_000, { cloud: true, chunks: 4, addedAt: 3000 }), D.meta('fb', 'partition.pdf', 'application/pdf', 300_000, { addedAt: 1000 })] }),
    exerciceAvec('Arpèges', { images: [D.meta('ia', 'capture.png', 'image/png', 90_000, { cloud: true, addedAt: 2000 })] }),
  ], { trash: [D.entreeExercice('Vieux', 0, {}, { files: [D.meta('fz', 'vieux.mp3', 'audio/mpeg', 1000, { cloud: true, addedAt: 500 })] })] });

  test('le panneau liste tous les fichiers avec taille, exercice, présence sur l\'appareil et dans le compte @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: etat() });
    await D.rangerOctets(page, 'fa', [1, 2, 3]);
    await D.ouvrirFichiers(page);
    await expect(D.panneauFichiers(page)).toContainText('Fichiers de l\'application');
    await expect(D.panneauFichiers(page).locator('.gs-files-sum')).toHaveText(`4 fichiers · ${D.taille(2_500_000 + 300_000 + 90_000 + 1000)} au total`);
    expect(await D.nomsFichiers(page), 'plus lourds d\'abord').toEqual(['boucle.mp3', 'partition.pdf', 'capture.png', 'vieux.mp3']);
    const l = (nom: string) => D.lignesFichiers(page).filter({ hasText: nom });
    await expect(l('boucle.mp3').locator('.gs-files-sub')).toHaveText('Technique › Gamme');
    await expect(l('boucle.mp3').locator('.gs-files-size')).toHaveText(D.taille(2_500_000));
    await expect(l('boucle.mp3').locator('.gs-files-badge')).toHaveText(['sur cet appareil', 'dans le compte']);
    await expect(l('partition.pdf').locator('.gs-files-badge')).toHaveText(['pas sur cet appareil']);
    await expect(l('capture.png').locator('.gs-files-sub')).toHaveText('Technique › Arpèges');
    await expect(l('capture.png').locator('.gs-files-badge')).toHaveText(['pas sur cet appareil', 'dans le compte']);
    await expect(l('vieux.mp3').locator('.gs-files-sub')).toHaveText('Corbeille');
    await expect(l('vieux.mp3').getByTitle('Supprimer ce fichier de l\'exercice, de l\'appareil et du compte'), 'un fichier de la corbeille ne se supprime pas d\'ici').toHaveCount(0);
  });

  test('les onglets Audio, Images et PDF filtrent et annoncent leur nombre ; le tri change l\'ordre', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: etat() });
    await D.ouvrirFichiers(page);
    await expect(D.panneauFichiers(page).locator('.gs-hist-tab')).toHaveText(['Tout (4)', 'Audio (2)', 'Images (1)', 'PDF et autres (1)']);
    await D.ongletFichiers(page, /^Audio/).click();
    expect(await D.nomsFichiers(page)).toEqual(['boucle.mp3', 'vieux.mp3']);
    await expect(D.panneauFichiers(page).locator('.gs-files-sum')).toContainText('4 fichiers');
    await expect(D.panneauFichiers(page).locator('.gs-files-sum')).toContainText('2 affichés');
    await D.ongletFichiers(page, /^Images/).click();
    expect(await D.nomsFichiers(page)).toEqual(['capture.png']);
    await expect(D.panneauFichiers(page).locator('.gs-files-sum')).toContainText('1 affiché');
    await D.ongletFichiers(page, /^Tout/).click();
    const tri = D.panneauFichiers(page).getByRole('combobox', { name: 'Trier les fichiers' });
    await tri.selectOption('name');
    expect(await D.nomsFichiers(page)).toEqual(['boucle.mp3', 'capture.png', 'partition.pdf', 'vieux.mp3']);
    await tri.selectOption('added');
    expect(await D.nomsFichiers(page)).toEqual(['boucle.mp3', 'capture.png', 'partition.pdf', 'vieux.mp3']);   // ajoutés à 3000, 2000, 1000, 500
    await tri.selectOption('exercise');
    expect(await D.nomsFichiers(page)).toEqual(['vieux.mp3', 'capture.png', 'boucle.mp3', 'partition.pdf']);   // « » (corbeille : sans exercice), Arpèges, Gamme, Gamme
  });

  test('sans aucun fichier : « Aucun fichier. » et « ← Paramètres » ramène aux réglages', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']) });
    await D.ouvrirFichiers(page);
    await expect(D.panneauFichiers(page)).toContainText('Aucun fichier.');
    await expect(D.panneauFichiers(page).locator('.gs-files-sum')).toHaveText('0 fichier · 0 o au total');
    await D.panneauFichiers(page).getByRole('button', { name: '← Paramètres' }).click();
    await expect(D.panneauFichiers(page)).toHaveCount(0);
    await expect(page.locator('.settings-panel')).toBeVisible();
  });

  test('✕ supprime le fichier de l\'exercice et de l\'appareil après confirmation @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: etat() });
    await D.rangerOctets(page, 'fb', [1, 2, 3]);
    await D.ouvrirFichiers(page);
    await D.lignesFichiers(page).filter({ hasText: 'partition.pdf' }).getByTitle('Supprimer ce fichier de l\'exercice, de l\'appareil et du compte').click();
    await expect(D.boite(page)).toContainText('Supprimer « partition.pdf » ?');
    await expect(D.boite(page)).toContainText(`Technique › Gamme · ${D.taille(300_000)}. Il sera retiré de l'exercice, de cet appareil et du compte.`);
    await D.refuser(page);
    await expect(D.lignesFichiers(page)).toHaveCount(4);
    expect(await D.idsRanges(page)).toEqual(['fb']);
    await D.lignesFichiers(page).filter({ hasText: 'partition.pdf' }).getByTitle(/^Supprimer ce fichier/).click();
    await D.confirmer(page, 'Supprimer');
    await expect(D.lignesFichiers(page)).toHaveCount(3);
    await expect(D.ongletFichiers(page, /^Tout/)).toHaveText('Tout (3)');
    expect((await D.exo(page, 'Gamme')).files.map((f: any) => f.name)).toEqual(['boucle.mp3']);
    expect(await D.idsRanges(page)).toEqual([]);
  });

  test('✕ sur une image retire aussi les copies liées de l\'exercice', async ({ page, ouvrirAppli }) => {
    const image = D.meta('ia', 'capture.png', 'image/png', 90_000);
    const e: any = D.etatDonnees([exerciceAvec('Original', { images: [image], linkId: 'L1' }), exerciceAvec('Copie liée', { images: [image], linkId: 'L1' })]);
    await ouvrirAppli({ accueil: 'jamais', etat: e });
    await D.ouvrirFichiers(page);
    await expect(D.lignesFichiers(page)).toHaveCount(1);
    await expect(D.lignesFichiers(page).locator('.gs-files-sub')).toHaveText('Technique › Original (+1 copie liée)');
    await D.lignesFichiers(page).getByTitle(/^Supprimer ce fichier/).click();
    await expect(D.boite(page)).toContainText('et ses copies liées');
    await D.confirmer(page, 'Supprimer');
    await expect(D.panneauFichiers(page)).toContainText('Aucun fichier.');
    expect((await D.exo(page, 'Original')).images).toEqual([]);
    expect((await D.exo(page, 'Copie liée')).images).toEqual([]);
  });

  test('⇩ libère la place sur l\'appareil sans toucher à la fiche (seulement pour un fichier gardé dans le compte)', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: etat() });
    await D.rangerOctets(page, 'fa', [1, 2, 3]);
    await D.ouvrirFichiers(page);
    const libere = (nom: string) => D.lignesFichiers(page).filter({ hasText: nom }).getByTitle(/^Libérer de la place sur cet appareil/);
    await expect(libere('partition.pdf'), 'pas dans le compte : rien à libérer').toHaveCount(0);
    await expect(libere('vieux.mp3'), 'corbeille : pas de bouton').toHaveCount(0);
    await expect(D.lignesFichiers(page).filter({ hasText: 'boucle.mp3' }).locator('.gs-files-badge').first()).toHaveText('sur cet appareil');
    await libere('boucle.mp3').click();
    await expect(D.message(page, '« boucle.mp3 » retiré de cet appareil (gardé dans le compte).')).toBeVisible();
    await expect(D.lignesFichiers(page).filter({ hasText: 'boucle.mp3' }).locator('.gs-files-badge').first()).toHaveText('pas sur cet appareil');
    expect(await D.idsRanges(page)).toEqual([]);
    expect((await D.exo(page, 'Gamme')).files.map((f: any) => f.name), 'la fiche garde le fichier').toEqual(['boucle.mp3', 'partition.pdf']);
  });
});
