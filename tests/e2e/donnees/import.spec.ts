// MODULE « donnees » — IMPORTER (Paramètres › Données › Sauvegarde › Importer). Observé en boîte noire (16/12/2026) : le sélecteur de fichiers s'ouvre ; un JSON qui a une liste `instruments` déclenche la boîte
// « Importer cette sauvegarde ? » (nom du fichier, « Un instantané de tes données actuelles est gardé avant ») ; « Importer » garde l'instantané « Avant import d'un fichier JSON » dans les sauvegardes de secours,
// REMPLACE l'état, repart d'un historique vierge (Annuler grisé) et range l'ancien journal éventuel (`settings.sessionLog`) dans les lots mensuels. Autre chose : « Fichier invalide », rien ne change.
import { test, expect } from '../support/fixtures';
import * as D from './aide-donnees';

test.beforeEach(async ({ page }) => { await D.figerHorloge(page); });   // jamais l'heure réelle : voir `MIDI`

const exporte = (exos: string[], extra: Record<string, unknown> = {}, espace = 'Piano') => { const e: any = D.etatDonnees(exos, {}, extra); e.instruments[0].name = espace; return e; };

test.describe('Données : importer une sauvegarde @donnees', () => {
  test('« Importer » remplace les données par le contenu du fichier après confirmation @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Local 1', 'Local 2']) });
    await D.choisirPourImport(page, D.fichierJson('ma-sauvegarde.json', exporte(['Importé A', 'Importé B', 'Importé C'])));
    await expect(D.boite(page)).toContainText('Importer cette sauvegarde ?');
    await expect(D.boite(page)).toContainText('Tes données actuelles seront remplacées par le contenu de « ma-sauvegarde.json ».');
    await expect(D.boite(page)).toContainText('Un instantané de tes données actuelles est gardé avant.');
    await expect(D.boite(page).getByRole('button')).toHaveText(['Annuler', 'Importer']);
    // tant qu'on n'a pas confirmé, rien n'a bougé
    expect(await D.titresEnregistres(page)).toEqual(['Local 1', 'Local 2']);
    await D.confirmer(page, 'Importer');
    await D.attendreTitres(page, ['Importé A', 'Importé B', 'Importé C']);
    expect((await D.lireEtat(page)).instruments.map((i: any) => i.name)).toEqual(['Piano']);
  });

  test('« Annuler » (ou Échap) laisse tout en l\'état et ne garde aucun instantané', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Local']) });
    await D.choisirPourImport(page, D.fichierJson('autre.json', exporte(['Importé'])));
    await D.refuser(page);
    await D.choisirPourImport(page, D.fichierJson('autre.json', exporte(['Importé'])));
    await page.keyboard.press('Escape');
    await expect(D.boite(page)).toHaveCount(0);
    expect(await D.titresEnregistres(page)).toEqual(['Local']);
    expect(await D.secoursEnregistres(page)).toEqual([]);
  });

  test('l\'import est visible à l\'écran : le chapitre du fichier s\'affiche et les anciennes données ont disparu @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Local']) });
    await D.ouvrirTechnique(page);
    await expect(D.fiche(page, 'Local')).toBeVisible();
    await D.importerEtConfirmer(page, D.fichierJson('s.json', exporte(['Venu du fichier'])));
    await D.fermerPanneau(page);
    await D.ouvrirTechnique(page);
    await expect(D.fiche(page, 'Venu du fichier')).toBeVisible();
    await expect(D.fiche(page, 'Local')).toHaveCount(0);
  });

  test('avant de remplacer, un instantané des données actuelles est gardé dans les sauvegardes de secours, et on peut y revenir @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Local 1', 'Local 2']) });
    await D.importerEtConfirmer(page, D.fichierJson('s.json', exporte(['Importé'])));
    await D.attendreTitres(page, ['Importé']);
    const s = await D.secoursEnregistres(page);
    expect(s).toHaveLength(1);
    expect(s[0].reason).toBe('Avant import d\'un fichier JSON');
    expect(s[0].count).toBe(2);
    expect(Math.abs(s[0].at - D.MIDI)).toBeLessThan(60_000);
    expect(JSON.parse(s[0].json).instruments[0].categories[0].exercises.map((e: any) => e.title)).toEqual(['Local 1', 'Local 2']);
    // … et le panneau permet de revenir
    await D.fermerPanneau(page);
    await D.ouvrirSecours(page);
    await D.lignesSecours(page).first().getByRole('button', { name: 'Restaurer' }).click();
    await D.confirmer(page, 'Restaurer');
    await D.attendreTitres(page, ['Local 1', 'Local 2']);
  });

  test('l\'historique Annuler / Rétablir repart de zéro : on ne peut pas « annuler » l\'import', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Local']) });
    await D.ouvrirTechnique(page);
    const champ = D.fiche(page, 'Local').locator('input.exercise-title').first();
    await champ.fill('Local modifié'); await champ.press('Enter');
    expect((await D.historique(page)).annuler, 'une modification a été faite').toBe(true);
    await D.importerEtConfirmer(page, D.fichierJson('s.json', exporte(['Importé'])));
    await D.fermerPanneau(page);
    expect(await D.historique(page)).toEqual({ annuler: false, retablir: false });
  });

  test('le fichier importé est enregistré tout de suite : il survit à un rechargement @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Local']) });
    await D.importerEtConfirmer(page, D.fichierJson('s.json', exporte(['Importé'])));
    await D.attendreTitres(page, ['Importé']);
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    expect(await D.titresEnregistres(page)).toEqual(['Importé']);
  });

  test('un fichier à la suite d\'un export complet reproduit tout : exercices, corbeille, sessions, réglages @critique', async ({ page, ouvrirAppli }) => {
    const reglages = { trash: [D.entreeExercice('Supprimé')], guidedSessions: [{ id: 's1', name: 'Ma séance', instrumentId: 'esp-0', steps: [{ id: 'p1', exerciseId: 'ex-gamme', minutes: 7, note: '', hidden: [] }] }], prefs: { tempoStep: 5, defaultMinutes: 10 } };
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme'], reglages) });
    const exporteFichier = await D.exporterJson(page);
    await D.fermerPanneau(page);
    // on abîme tout, puis on réimporte l'export
    await D.importerEtConfirmer(page, D.fichierJson('vide.json', exporte(['Autre chose'])));
    await D.attendreTitres(page, ['Autre chose']);
    await D.importerEtConfirmer(page, { name: exporteFichier.nom, mimeType: 'application/json', buffer: exporteFichier.octets });
    await D.attendreTitres(page, ['Gamme']);
    const etat = await D.lireEtat(page);
    expect(etat.instruments[0].name).toBe('Basse');
    expect(etat.settings.trash.map((t: any) => t.data.title)).toEqual(['Supprimé']);
    expect(etat.settings.guidedSessions.map((g: any) => [g.name, g.steps[0].minutes])).toEqual([['Ma séance', 7]]);
    expect(etat.settings.prefs).toMatchObject({ tempoStep: 5, defaultMinutes: 10 });
  });

  test('une sauvegarde de secours téléchargée peut être réimportée telle quelle', async ({ page, ouvrirAppli }) => {
    const ancien = D.etatDonnees(['Ancien']);
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Actuel']), reglages: D.reglageSecours(D.secours(ancien, 'Avant test', 1, 1)) });
    await D.ouvrirSecours(page);
    const [f] = await D.telecharger(page, () => D.lignesSecours(page).first().getByRole('button', { name: 'Télécharger' }).click());
    await D.fermerPanneau(page);
    await D.importerEtConfirmer(page, { name: f.nom, mimeType: 'application/json', buffer: f.octets });
    await D.attendreTitres(page, ['Ancien']);
  });

  test('un fichier enregistré avec une marque d\'ordre des octets (BOM, Bloc-notes Windows) s\'importe', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Local']) });
    const f = { name: 'bom.json', mimeType: 'application/json', buffer: Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(JSON.stringify(exporte(['Avec BOM'])))]) };
    await D.importerEtConfirmer(page, f);
    await D.attendreTitres(page, ['Avec BOM']);
  });

  test('on peut choisir deux fois le même fichier de suite (le sélecteur est réinitialisé)', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Local']) });
    const f = D.fichierJson('meme.json', exporte(['Importé']));
    await D.choisirPourImport(page, f);
    await D.refuser(page);
    await D.fermerPanneau(page);
    await D.choisirPourImport(page, f);
    await expect(D.boite(page)).toContainText('Importer cette sauvegarde ?');
  });

  test('un espace actif manquant dans le fichier : le premier espace est ouvert', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Local']) });
    const fichier: any = exporte(['Importé']);
    delete fichier.activeInstrumentId;
    await D.importerEtConfirmer(page, D.fichierJson('s.json', fichier));
    await D.attendreTitres(page, ['Importé']);
    expect((await D.lireEtat(page)).activeInstrumentId).toBe('esp-0');
  });

  test('l\'import ne perd pas la corbeille de l\'appareil : celle du fichier la remplace, l\'ancienne est dans l\'instantané', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Local'], { trash: [D.entreeExercice('Ancien supprimé')] }) });
    await D.importerEtConfirmer(page, D.fichierJson('s.json', D.etatDonnees(['Importé'], { trash: [D.entreeExercice('Supprimé du fichier')] })));
    await D.attendreTitres(page, ['Importé']);
    expect((await D.corbeilleEnregistree(page)).map((t: any) => t.data.title)).toEqual(['Supprimé du fichier']);
    expect(JSON.parse((await D.secoursEnregistres(page))[0].json).settings.trash.map((t: any) => t.data.title)).toEqual(['Ancien supprimé']);
  });
});

test.describe('Données : fichiers refusés à l\'import @donnees', () => {
  const MAUVAIS: Array<[string, string | unknown]> = [
    ['du texte qui n\'est pas du JSON', 'ceci n\'est pas du JSON'],
    ['un fichier vide', ''],
    ['du JSON sans liste `instruments`', { exercices: ['a'] }],
    ['`instruments` qui n\'est pas une liste', { instruments: 'Basse' }],
    ['une simple liste', [1, 2, 3]],
    ['la valeur `null`', 'null'],
    ['un JSON coupé en route', '{"instruments": [{"id": "e", "name": "B"'],
  ];
  for (const [nom, contenu] of MAUVAIS) {
    test(`${nom} : « Fichier invalide », les données ne changent pas et aucun instantané n'est gardé ${nom === 'du texte qui n\'est pas du JSON' ? '@critique' : ''}`, async ({ page, ouvrirAppli }) => {
      await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Local']) });
      await D.choisirPourImport(page, D.fichierJson('mauvais.json', contenu));
      await expect(D.boite(page)).toContainText('Fichier invalide');
      await expect(D.boite(page)).toContainText('Ce fichier n\'est pas une sauvegarde TrainHub.');
      await expect(D.boite(page).getByRole('button')).toHaveText(['OK']);
      await D.confirmer(page, 'OK');
      expect(await D.titresEnregistres(page)).toEqual(['Local']);
      expect(await D.secoursEnregistres(page)).toEqual([]);
    });
  }

  // DO-03 : une liste `instruments` VIDE passe le contrôle ; l'import efface tout, l'appli n'a plus d'espace et lève une erreur à chaque ouverture (seule la sauvegarde de secours permet de revenir).
  test('une sauvegarde sans aucun espace est refusée comme invalide : les données ne sont pas vidées', async ({ page, ouvrirAppli }) => {
    test.fail(true, 'DO-03 : `{"instruments": []}` est accepté ; les données sont vidées, l\'appli reste sans espace et lève une erreur à chaque démarrage');
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Local']) });
    await D.choisirPourImport(page, D.fichierJson('vide.json', { instruments: [] }));
    await expect(D.boite(page)).toContainText('Fichier invalide');
    await D.confirmer(page, 'OK');
    expect(await D.titresEnregistres(page)).toEqual(['Local']);
  });

  // DO-04 : une liste `instruments` dont un élément est abîmé (null, nombre…) lève une exception dans la fonction de confirmation : rien ne change, mais l'utilisateur n'a AUCUN retour.
  for (const [nom, contenu] of [['un espace `null`', { instruments: [null] }], ['un espace qui est un nombre', { instruments: [1] }], ['un chapitre `null`', { instruments: [{ id: 'a', name: 'A', categories: [null] }] }]] as Array<[string, unknown]>) {
    test(`${nom} : l'import le dit au lieu de ne rien faire en silence`, async ({ page, ouvrirAppli }) => {
      test.fail(true, 'DO-04 : un fichier dont la liste `instruments` contient un élément abîmé passe le contrôle puis échoue sans aucun message (exception avalée)');
      await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Local']) });
      await D.choisirPourImport(page, D.fichierJson('abime.json', contenu));
      await D.boutonBoite(page, 'Importer').click();
      await expect(D.boite(page)).toContainText(/invalide|impossible|erreur/i);
      expect(await D.titresEnregistres(page)).toEqual(['Local']);
    });
  }

  test('une image ou un PDF choisi à la place d\'une sauvegarde est refusé de la même façon', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Local']) });
    await D.choisirPourImport(page, D.png('photo.png'));
    await expect(D.boite(page)).toContainText('Fichier invalide');
    expect(await D.titresEnregistres(page)).toEqual(['Local']);
  });
});

test.describe('Données : le journal des séances à l\'import @donnees', () => {
  const t = (iso: string) => new Date(iso).getTime();

  test('les séances du fichier (`settings.sessionLog`) sont rangées par mois et s\'ajoutent à celles de l\'appareil, sans doublon @critique', async ({ page, ouvrirAppli }) => {
    const reglages = D.moisJournal('2026-11', [D.seance('local-nov', t('2026-11-10T18:00:00+01:00')), D.seance('commune', t('2026-11-12T18:00:00+01:00'))]);
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Local']), reglages });
    const fichier: any = exporte(['Importé']);
    fichier.settings = { sessionLog: [D.seance('commune', t('2026-11-12T18:00:00+01:00')), D.seance('du-fichier-nov', t('2026-11-20T18:00:00+01:00')), D.seance('du-fichier-oct', t('2026-10-05T18:00:00+02:00'))] };
    await D.importerEtConfirmer(page, D.fichierJson('s.json', fichier));
    await D.attendreTitres(page, ['Importé']);
    await expect.poll(async () => Object.keys(await D.journalEnregistre(page)).sort()).toEqual(['2026-10', '2026-11']);
    const j = await D.journalEnregistre(page);
    expect(j['2026-11'].records.map((r: any) => r.id).sort()).toEqual(['commune', 'du-fichier-nov', 'local-nov']);
    expect(j['2026-10'].records.map((r: any) => r.id)).toEqual(['du-fichier-oct']);
    // le journal n'est plus gardé dans l'état principal
    const etat = await D.lireEtat(page);
    expect(etat.settings.sessionLog).toBeUndefined();
    expect(etat.settings.logRev).toBeUndefined();
  });

  test('une séance que l\'appareil a supprimée ne revient pas avec le fichier', async ({ page, ouvrirAppli }) => {
    const reglages = D.moisJournal('2026-11', [D.seance('restante', t('2026-11-10T18:00:00+01:00'))], ['effacee']);
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Local']), reglages });
    const fichier: any = exporte(['Importé']);
    fichier.settings = { sessionLog: [D.seance('effacee', t('2026-11-11T18:00:00+01:00'))] };
    await D.importerEtConfirmer(page, D.fichierJson('s.json', fichier));
    await D.attendreTitres(page, ['Importé']);
    expect((await D.journalEnregistre(page))['2026-11'].records.map((r: any) => r.id)).toEqual(['restante']);
  });

  test('les séances de l\'ancienne appli (sans `date`, seulement `endedAt`) sont rangées dans le bon mois', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Local']) });
    const fichier: any = exporte(['Importé']);
    fichier.settings = { sessionLog: [{ id: 'ancienne', instrumentId: 'esp-0', endedAt: t('2026-09-14T20:00:00+02:00'), totalSec: 600, steps: [] }] };
    await D.importerEtConfirmer(page, D.fichierJson('s.json', fichier));
    await expect.poll(async () => Object.keys(await D.journalEnregistre(page))).toEqual(['2026-09']);
    expect((await D.journalEnregistre(page))['2026-09'].records[0]).toMatchObject({ id: 'ancienne', date: t('2026-09-14T20:00:00+02:00') });
  });

  test('les entrées du journal sans identifiant ou qui ne sont pas des objets sont écartées sans erreur', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Local']) });
    const fichier: any = exporte(['Importé']);
    fichier.settings = { sessionLog: [null, 12, 'texte', { totalSec: 5 }, D.seance('ok', t('2026-11-02T18:00:00+01:00'))] };
    await D.importerEtConfirmer(page, D.fichierJson('s.json', fichier));
    await D.attendreTitres(page, ['Importé']);
    expect(Object.values(await D.journalEnregistre(page)).flatMap((m) => m.records.map((r: any) => r.id))).toEqual(['ok']);
  });
});
