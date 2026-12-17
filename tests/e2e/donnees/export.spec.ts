// MODULE « donnees » — EXPORTER (Paramètres › Données › Sauvegarde › Exporter). Observé en boîte noire (16/12/2026) : un clic télécharge `trainhub-sauvegarde-AAAA-MM-JJ.json` — l'état complet et, dans
// `settings.sessionLog`, tout le journal des séances (le journal vit à part, un lot par mois : `trainhub.log.AAAA-MM`). Quand des exercices ont des images, une boîte demande « Sans les images » (le JSON seul)
// ou « Avec les images » : dossier « images » choisi par l'utilisateur si le navigateur sait (`showDirectoryPicker`), sinon archive ZIP « trainhub-images-AAAA-MM-JJ.zip ».
// Les téléchargements sont fabriqués par l'appli puis relus par le test ; les images posées dans IndexedDB le sont par le test (aucun fichier suivi ou non par git).
import { test, expect } from '../support/fixtures';
import * as D from './aide-donnees';

test.beforeEach(async ({ page }) => { await D.figerHorloge(page); });   // jamais l'heure réelle : voir `MIDI`

const PNG = D.png('modele.png', [192, 57, 43], 40, 20).buffer;
const PNG2 = D.png('autre.png', [30, 90, 200], 30, 30).buffer;
const aujourdhui = () => D.jourParis(D.MIDI);   // midi à Paris : même jour en UTC, donc le DO-01 ne joue pas ici (il a son propre test à 00 h 30)

test.describe('Données : exporter une sauvegarde @donnees', () => {
  test('« Exporter » télécharge un fichier JSON daté qui contient les exercices, les réglages et la corbeille @critique', async ({ page, ouvrirAppli }) => {
    const etat = D.etatDonnees(['Gamme', 'Arpèges'], { trash: [D.entreeExercice('Vieux')] });
    await ouvrirAppli({ accueil: 'jamais', etat });
    const f = await D.exporterJson(page);
    expect(f.nom).toBe(`trainhub-sauvegarde-${aujourdhui()}.json`);
    expect(f.json, 'le fichier est un JSON valide').not.toBeNull();
    expect(f.json.instruments.map((i: any) => i.name)).toEqual(['Basse']);
    expect(f.json.instruments[0].categories[0].exercises.map((e: any) => e.title)).toEqual(['Gamme', 'Arpèges']);
    expect(f.json.activeInstrumentId).toBe('esp-0');
    expect(f.json.settings.trash.map((t: any) => t.data.title)).toEqual(['Vieux']);
    expect(Object.keys(f.json.settings), 'les réglages de l\'appli voyagent aussi').toEqual(expect.arrayContaining(['metronome', 'guidedSessions', 'sessionPlan', 'appearance', 'prefs', 'statsRules']));
  });

  test('le fichier est lisible : mis en forme (retraits de 2 espaces) et sans réglage propre à la synchro (`logRev`)', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']) });
    const f = await D.exporterJson(page);
    expect(f.texte.startsWith('{\n  "instruments": [\n    {')).toBe(true);
    expect(f.json.settings.logRev).toBeUndefined();
  });

  test('le journal des séances (rangé à part, un lot par mois) est inclus dans `settings.sessionLog`, séances de tous les mois @critique', async ({ page, ouvrirAppli }) => {
    const reglages = {
      ...D.moisJournal('2026-10', [D.seance('r-oct', new Date('2026-10-12T18:00:00+02:00').getTime())]),
      ...D.moisJournal('2026-11', [D.seance('r-nov-1', new Date('2026-11-03T18:00:00+01:00').getTime()), D.seance('r-nov-2', new Date('2026-11-20T18:00:00+01:00').getTime())]),
    };
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']), reglages });
    const f = await D.exporterJson(page);
    expect(f.json.settings.sessionLog.map((r: any) => r.id).sort()).toEqual(['r-nov-1', 'r-nov-2', 'r-oct']);
    // L'export ne retire rien à l'appareil : le journal reste rangé par mois.
    expect(Object.keys(await D.journalEnregistre(page)).sort()).toEqual(['2026-10', '2026-11']);
  });

  test('une séance supprimée du journal ne repart pas dans l\'export', async ({ page, ouvrirAppli }) => {
    const reglages = D.moisJournal('2026-11', [D.seance('gardee', new Date('2026-11-03T18:00:00+01:00').getTime())], ['supprimee']);
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']), reglages });
    const f = await D.exporterJson(page);
    expect(f.json.settings.sessionLog.map((r: any) => r.id)).toEqual(['gardee']);
  });

  test('l\'export reflète ce qui vient d\'être modifié (rien n\'attend d\'être enregistré)', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']) });
    await D.ouvrirTechnique(page);
    const champ = D.fiche(page, 'Gamme').locator('input.exercise-title').first();
    await champ.fill('Gamme renommée');
    await champ.press('Enter');
    const f = await D.exporterJson(page);
    expect(f.json.instruments[0].categories[0].exercises[0].title).toBe('Gamme renommée');
  });

  test('sans image, aucune question n\'est posée : le JSON part tout de suite', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']) });
    await D.ouvrirDonnees(page);
    const [f] = await D.telecharger(page, () => D.ligneReglage(page, 'Exporter').click());
    expect(f.nom).toMatch(/^trainhub-sauvegarde-\d{4}-\d{2}-\d{2}\.json$/);
    await expect(D.boite(page)).toHaveCount(0);
  });

  // DO-01 : le jour du nom de fichier est celui d'UTC (`toISOString`), pas celui de l'utilisateur : entre minuit et 1 h / 2 h du matin à Paris, la sauvegarde porte la date de la veille.
  test('le fichier porte la date du jour de l\'utilisateur, même juste après minuit @critique', async ({ page, ouvrirAppli }) => {
    test.fail(true, 'DO-01 : le nom du fichier utilise la date UTC (toISOString) : à 00 h 30 heure de Paris la sauvegarde est datée de la veille');
    await page.clock.install({ time: new Date('2026-12-17T00:30:00+01:00') });
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']) });
    const f = await D.exporterJson(page);
    expect(f.nom).toBe('trainhub-sauvegarde-2026-12-17.json');
  });
});

test.describe('Données : exporter avec les images @donnees', () => {
  const images = () => D.etatAvecImages([{ titre: 'Gamme', images: [{ id: 'img-a', name: 'a.png', size: PNG.length }, { id: 'img-b', name: 'b.png', size: PNG2.length, type: 'image/png' }] }, { titre: 'Arpèges', images: [] }]);

  // Les tests qui font LIRE le contenu des images (archive, dossier) ont besoin de vrais Blob dans IndexedDB : ignorés sous WebKit-Linux (ENV-FI-01) ; les autres posent des octets bruts, qui y entrent partout.
  const blobs = (test: any, browserName: string) => D.sansBlobIndexedDB(test, browserName);
  async function ouvrirAvecImages(page: any, ouvrirAppli: any, mode: 'absent' | 'abandon' | 'refus' | 'dossier', etat = images(), vrai = true) {
    await D.fauxSelecteurDeDossier(page, mode);
    await ouvrirAppli({ accueil: 'jamais', etat });
    await D.rangerOctets(page, 'img-a', PNG, vrai ? 'image/png' : undefined);
    await D.rangerOctets(page, 'img-b', PNG2, vrai ? 'image/png' : undefined);
  }
  async function lancerExport(page: any) {
    await D.ouvrirDonnees(page);
    await D.ligneReglage(page, 'Exporter').click();
  }

  test('avec des images, une boîte demande s\'il faut les ajouter à la sauvegarde ; « Annuler » n\'exporte rien du tout', async ({ page, ouvrirAppli }) => {
    await ouvrirAvecImages(page, ouvrirAppli, 'absent', images(), false);
    await lancerExport(page);
    await expect(D.boite(page)).toContainText('Exporter une sauvegarde');
    await expect(D.boite(page)).toContainText('Tes exercices ont 2 images. Les ajouter à la sauvegarde ?');
    await expect(D.boite(page)).toContainText('Les images sont exportées à part, dans un dossier « images ».');
    await expect(D.boite(page).getByRole('button')).toHaveText(['Annuler', 'Sans les images', 'Avec les images']);
    await D.refuser(page);
    // Preuve qu'il n'est rien parti : l'export suivant est le PREMIER téléchargement de la page.
    const [f] = await D.telecharger(page, async () => { await D.ligneReglage(page, 'Exporter').click(); await D.confirmer(page, 'Sans les images'); });
    expect(f.nom).toMatch(/\.json$/);
  });

  test('une seule image : la boîte le dit au singulier', async ({ page, ouvrirAppli, browserName }) => {
    await D.fauxSelecteurDeDossier(page, 'absent');
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatAvecImages([{ titre: 'Gamme', images: [{ id: 'img-a', name: 'a.png', size: PNG.length }] }]) });
    await lancerExport(page);
    await expect(D.boite(page)).toContainText('Tes exercices ont 1 image. Les ajouter à la sauvegarde ?');
  });

  test('« Sans les images » ne télécharge que le JSON (aucune archive ne suit) @critique', async ({ page, ouvrirAppli, browserName }) => {
    blobs(test, browserName);
    await ouvrirAvecImages(page, ouvrirAppli, 'absent');
    await D.ouvrirDonnees(page);
    const telechargements: string[] = [];
    page.on('download', (d) => telechargements.push(d.suggestedFilename()));
    await D.ligneReglage(page, 'Exporter').click();
    await D.confirmer(page, 'Sans les images');
    await expect.poll(() => telechargements.length).toBe(1);
    // Sentinelle : un 2ᵉ export « Avec » arrive APRÈS ; si « Sans » avait lancé une archive, elle serait passée avant ce JSON.
    await D.ligneReglage(page, 'Exporter').click();
    await D.confirmer(page, 'Avec les images');
    await expect.poll(() => telechargements.length).toBe(3);
    expect(telechargements.map((n) => n.split('.').pop())).toEqual(['json', 'json', 'zip']);
  });

  test('« Avec les images » sans dossier à choisir : une archive ZIP « images/Espace - Titre - n.png » contient les vraies images @critique', async ({ page, ouvrirAppli, browserName }) => {
    blobs(test, browserName);
    await ouvrirAvecImages(page, ouvrirAppli, 'absent');
    await D.ouvrirDonnees(page);
    const fichiers = await D.telecharger(page, async () => { await D.ligneReglage(page, 'Exporter').click(); await D.confirmer(page, 'Avec les images'); }, 2);
    const json = fichiers.find((f) => f.nom.endsWith('.json'))!, zip = fichiers.find((f) => f.nom.endsWith('.zip'))!;
    expect(json.nom).toBe(`trainhub-sauvegarde-${aujourdhui()}.json`);
    expect(zip.nom).toBe(`trainhub-images-${aujourdhui()}.zip`);
    const entrees = D.lireZip(zip.octets);
    expect(entrees.map((e) => e.nom)).toEqual(['images/Basse - Gamme - 1.png', 'images/Basse - Gamme - 2.png']);
    expect(entrees.every((e) => e.crcOk), 'somme de contrôle de chaque entrée').toBe(true);
    expect(entrees[0].octets.equals(PNG)).toBe(true);
    expect(entrees[1].octets.equals(PNG2)).toBe(true);
    await expect(D.message(page, 'Images exportées (archive ZIP, dossier « images » à l\'intérieur) (2/2).')).toBeVisible();
  });

  test('les noms de fichiers sont nettoyés (caractères interdits), raccourcis à 60 caractères et numérotés quand deux exercices portent le même titre', async ({ page, ouvrirAppli, browserName }) => {
    blobs(test, browserName);
    const long = 'Un titre très long '.repeat(6).trim();
    const etat: any = D.etatAvecImages([
      { titre: 'AC/DC : « Back? »', images: [{ id: 'img-a', name: 'a.png', size: PNG.length }] },
      { titre: long, images: [{ id: 'img-b', name: 'b.png', size: PNG2.length }] },
    ]);
    // un 2ᵉ exercice de même titre que le 1ᵉʳ, dans un autre chapitre, avec une image JPEG
    etat.instruments[0].categories.push({ id: 'ch-1', name: 'Autre', color: '#fff', folders: [], exercises: [{ ...etat.instruments[0].categories[0].exercises[0], id: 'doublon', images: [{ id: 'img-c', name: 'c.png', type: 'image/png', size: PNG.length, addedAt: 1 }] }] });
    await D.fauxSelecteurDeDossier(page, 'absent');
    await ouvrirAppli({ accueil: 'jamais', etat });
    for (const [id, o, t] of [['img-a', PNG, 'image/png'], ['img-b', PNG2, 'image/png'], ['img-c', PNG, 'image/png']] as const) await D.rangerOctets(page, id, o, t);
    await D.ouvrirDonnees(page);
    const fichiers = await D.telecharger(page, async () => { await D.ligneReglage(page, 'Exporter').click(); await D.confirmer(page, 'Avec les images'); }, 2);
    const noms = D.lireZip(fichiers.find((f) => f.nom.endsWith('.zip'))!.octets).map((e) => e.nom);
    expect(noms[0]).toBe('images/Basse - AC_DC _ « Back_ » - 1.png');
    expect(noms[1], 'titre coupé à 60 caractères').toMatch(/^images\/Basse - Un titre très long Un titre très long Un titre très long Un {1,2}- 1\.png$/);
    expect(noms[1].split(' - ')[1].length).toBeLessThanOrEqual(60);
    expect(noms[2], 'même nom : numéroté').toBe('images/Basse - AC_DC _ « Back_ » - 1 (2).png');
  });

  test('une image dont le contenu n\'est pas sur l\'appareil est comptée « absente » ; les autres partent quand même', async ({ page, ouvrirAppli, browserName }) => {
    blobs(test, browserName);
    await D.fauxSelecteurDeDossier(page, 'absent');
    await ouvrirAppli({ accueil: 'jamais', etat: images() });
    await D.rangerOctets(page, 'img-a', PNG, 'image/png');   // img-b : métadonnées seules
    await D.ouvrirDonnees(page);
    const fichiers = await D.telecharger(page, async () => { await D.ligneReglage(page, 'Exporter').click(); await D.confirmer(page, 'Avec les images'); }, 2);
    expect(D.lireZip(fichiers.find((f) => f.nom.endsWith('.zip'))!.octets).map((e) => e.nom)).toEqual(['images/Basse - Gamme - 1.png']);
    await expect(D.message(page, /^Images exportées \(archive ZIP.*\(1\/2, 1 absentes? de cet appareil\)\.$/)).toBeVisible();
  });

  // DO-02 : « 1 absentes » (pluriel pour un seul).
  test('le message d\'une seule image absente s\'accorde au singulier', async ({ page, ouvrirAppli, browserName }) => {
    blobs(test, browserName);
    test.fail(true, 'DO-02 : le message dit « 1 absentes de cet appareil » (pas d\'accord au singulier)');
    await D.fauxSelecteurDeDossier(page, 'absent');
    await ouvrirAppli({ accueil: 'jamais', etat: images() });
    await D.rangerOctets(page, 'img-a', PNG, 'image/png');
    await D.ouvrirDonnees(page);
    await D.surveillerMessages(page);
    await D.telecharger(page, async () => { await D.ligneReglage(page, 'Exporter').click(); await D.confirmer(page, 'Avec les images'); }, 2);
    await expect.poll(async () => (await D.messagesVus(page)).join('|')).toContain('Images exportées');
    expect((await D.messagesVus(page)).join('|')).toContain('1 absente de cet appareil');
  });

  test('aucune image n\'est présente sur l\'appareil : « Rien à exporter » et aucune archive vide', async ({ page, ouvrirAppli }) => {
    await D.fauxSelecteurDeDossier(page, 'absent');
    await ouvrirAppli({ accueil: 'jamais', etat: images() });   // métadonnées seulement
    await D.ouvrirDonnees(page);
    const telechargements: string[] = [];
    page.on('download', (d) => telechargements.push(d.suggestedFilename()));
    await D.ligneReglage(page, 'Exporter').click();
    await D.boutonBoite(page, 'Avec les images').click();
    await expect(D.boite(page)).toContainText('Rien à exporter');
    await expect(D.boite(page)).toContainText('Aucune image n\'est enregistrée sur cet appareil.');
    expect(telechargements.map((n) => n.split('.').pop()), 'le JSON est parti, pas d\'archive').toEqual(['json']);
  });

  test('navigateur qui sait écrire dans un dossier : les images y sont écrites dans « images », sans archive @critique', async ({ page, ouvrirAppli, browserName }) => {
    blobs(test, browserName);
    await ouvrirAvecImages(page, ouvrirAppli, 'dossier');
    await D.ouvrirDonnees(page);
    const telechargements: string[] = [];
    page.on('download', (d) => telechargements.push(d.suggestedFilename()));
    await D.ligneReglage(page, 'Exporter').click();
    await D.confirmer(page, 'Avec les images');
    await expect(D.message(page, 'Images exportées dans le dossier « images » (2/2).')).toBeVisible();
    const ecrit = await page.evaluate(() => (window as any).__dossier);
    expect(ecrit.__sousDossier).toBe('images');
    expect(ecrit['Basse - Gamme - 1.png']).toEqual(Array.from(PNG));
    expect(ecrit['Basse - Gamme - 2.png']).toEqual(Array.from(PNG2));
    expect(telechargements.map((n) => n.split('.').pop())).toEqual(['json']);
  });

  test('si l\'utilisateur ferme le sélecteur de dossier, rien n\'est exporté et aucune erreur n\'est affichée', async ({ page, ouvrirAppli }) => {
    await ouvrirAvecImages(page, ouvrirAppli, 'abandon', images(), false);
    await D.ouvrirDonnees(page);
    const telechargements: string[] = [];
    page.on('download', (d) => telechargements.push(d.suggestedFilename()));
    await D.ligneReglage(page, 'Exporter').click();
    await D.confirmer(page, 'Avec les images');
    await expect.poll(() => page.evaluate(() => (window as any).__selecteurAppele)).toBe(1);
    // Sentinelle : un export « Sans » qui suit arrive le DEUXIÈME ; l'archive n'est jamais partie.
    await D.ligneReglage(page, 'Exporter').click();
    await D.confirmer(page, 'Sans les images');
    await expect.poll(() => telechargements.length).toBe(2);
    expect(telechargements.map((n) => n.split('.').pop())).toEqual(['json', 'json']);
    await expect(D.boite(page)).toHaveCount(0);
  });

  test('si le sélecteur de dossier échoue (refus, navigateur limité), l\'appli se rabat sur l\'archive ZIP', async ({ page, ouvrirAppli, browserName }) => {
    blobs(test, browserName);
    await ouvrirAvecImages(page, ouvrirAppli, 'refus');
    await D.ouvrirDonnees(page);
    const fichiers = await D.telecharger(page, async () => { await D.ligneReglage(page, 'Exporter').click(); await D.confirmer(page, 'Avec les images'); }, 2);
    expect(fichiers.map((f) => f.nom.split('.').pop()).sort()).toEqual(['json', 'zip']);
    expect(D.lireZip(fichiers.find((f) => f.nom.endsWith('.zip'))!.octets)).toHaveLength(2);
  });

  test('les images de la corbeille ne sont pas exportées avec les exercices', async ({ page, ouvrirAppli, browserName }) => {
    blobs(test, browserName);
    const etat: any = D.etatAvecImages([{ titre: 'Gamme', images: [{ id: 'img-a', name: 'a.png', size: PNG.length }] }], {
      trash: [D.entreeExercice('Vieux', 1, {}, { images: [{ id: 'img-b', name: 'b.png', type: 'image/png', size: PNG2.length, addedAt: 1 }] })],
    });
    await D.fauxSelecteurDeDossier(page, 'absent');
    await ouvrirAppli({ accueil: 'jamais', etat });
    await D.rangerOctets(page, 'img-a', PNG, 'image/png');
    await D.rangerOctets(page, 'img-b', PNG2, 'image/png');
    await D.ouvrirDonnees(page);
    const fichiers = await D.telecharger(page, async () => { await D.ligneReglage(page, 'Exporter').click(); await expect(D.boite(page)).toContainText('Tes exercices ont 1 image.'); await D.confirmer(page, 'Avec les images'); }, 2);
    expect(D.lireZip(fichiers.find((f) => f.nom.endsWith('.zip'))!.octets).map((e) => e.nom)).toEqual(['images/Basse - Gamme - 1.png']);
  });
});
