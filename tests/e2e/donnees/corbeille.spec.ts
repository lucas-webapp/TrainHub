// MODULE « donnees » — CORBEILLE (bouton « Corbeille » du haut ; menu « ⋯ » au téléphone). Observé en boîte noire (16/12/2026) : `settings.trash`, le plus récent en tête, 50 éléments au plus. Chaque ligne dit
// « Exercice · … », « Dossier · … », « Espace · … (n exercices, m sessions) » ou « Session guidée · … » et la date de suppression ; « Restaurer » remet l'élément à sa place (ou, si sa place n'existe plus, dans
// le premier chapitre / à la racine) ; « Supprimer définitivement » demande confirmation ; « Vider les plus anciens… » propose 7 / 30 / 90 jours ; « Vider la corbeille » demande confirmation. Les fichiers
// et images joints restent dans IndexedDB tant que l'élément est à la corbeille, et partent avec lui quand il est supprimé pour de bon (sauf si une copie liée encore en bibliothèque s'en sert).
// Les parcours « supprimer puis annuler » sont éprouvés par `bibliotheque` ; ici le panneau et ses effets sur les données. Les détails fins sont aussi tenus par le banc historique `corbeille`.
import { test, expect } from '../support/fixtures';
import * as D from './aide-donnees';
import { actionExercice } from '../bibliotheque/aide-bibliotheque';

test.describe('Données : le panneau de la corbeille @donnees', () => {
  test('une corbeille vide le dit et n\'offre aucun bouton de vidage @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']) });
    await D.ouvrirCorbeille(page);
    await expect(D.panneauCorbeille(page)).toContainText('Corbeille');
    await expect(D.panneauCorbeille(page)).toContainText('La corbeille est vide.');
    await expect(D.lignesCorbeille(page)).toHaveCount(0);
    await expect(D.panneauCorbeille(page).getByRole('button', { name: /Vider/ })).toHaveCount(0);
    await D.panneauCorbeille(page).getByRole('button', { name: 'Fermer' }).click();
    await expect(D.panneauCorbeille(page)).toHaveCount(0);
  });

  test('chaque type d\'élément a son libellé et sa date de suppression, le plus récent en haut @critique', async ({ page, ouvrirAppli }) => {
    const instrument = { id: 'esp-p', name: 'Piano', categories: [{ id: 'ch-p', name: 'Gammes', folders: [], exercises: [D.exoCorbeille('Do majeur'), D.exoCorbeille('Ré majeur')] }, { id: 'ch-p2', name: 'Autre', folders: [{ id: 'sd', name: 'Sous', folders: [], exercises: [D.exoCorbeille('Trille')] }], exercises: [] }] };
    const trash = [
      { id: 't1', type: 'session', data: { id: 's1', name: 'Échauffement', instrumentId: 'esp-0', steps: [] }, plan: [], deletedAt: new Date('2026-11-26T10:00:00+01:00').getTime() },
      { id: 't2', type: 'instrument', data: instrument, sessions: [{ id: 'sp', name: 'S piano', steps: [] }], sessionFolders: [], plan: [], deletedAt: new Date('2026-11-25T09:30:00+01:00').getTime() },
      D.entreeDossier('Slap', ['Pouce', 'Pop'], 0, { deletedAt: new Date('2026-11-24T08:15:00+01:00').getTime() }),
      D.entreeExercice('Vieux riff', 0, { deletedAt: new Date('2026-11-01T18:00:00+01:00').getTime() }),
    ];
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme'], { trash }) });
    await D.ouvrirCorbeille(page);
    await D.attendreLibelles(page, ['Session guidée · Échauffement', 'Espace · Piano (3 exercices, 1 session)', 'Dossier · Slap', 'Exercice · Vieux riff']);
    const dates = await D.lignesCorbeille(page).locator('.backups-reason').allInnerTexts();
    expect(dates[0]).toMatch(/26\/11\/2026.{1,3}10:00:00/);
    expect(dates[3]).toMatch(/01\/11\/2026.{1,3}18:00:00/);
    await expect(D.lignesCorbeille(page).first().getByRole('button')).toHaveText(['Restaurer', 'Supprimer définitivement']);
  });

  test('un espace à un exercice et sans session s\'écrit « 1 exercice, 0 session »', async ({ page, ouvrirAppli }) => {
    const instrument = { id: 'esp-p', name: 'Piano', categories: [{ id: 'ch-p', name: 'Gammes', folders: [], exercises: [D.exoCorbeille('Do majeur')] }] };
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme'], { trash: [{ id: 't1', type: 'instrument', data: instrument, sessions: [], sessionFolders: [], plan: [], deletedAt: Date.now() }] }) });
    await D.ouvrirCorbeille(page);
    await D.attendreLibelles(page, ['Espace · Piano (1 exercice, 0 session)']);
  });

  test('l\'exercice supprimé depuis la bibliothèque apparaît dans la corbeille, se restaure à sa place et la corbeille se vide @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Alpha', 'Bravo', 'Charlie']) });
    await D.ouvrirTechnique(page);
    await actionExercice(page, D.fiche(page, 'Bravo'), 'Supprimer…');
    await D.confirmer(page, 'Supprimer');
    await D.attendreTitres(page, ['Alpha', 'Charlie']);
    await D.ouvrirCorbeille(page);
    await D.attendreLibelles(page, ['Exercice · Bravo']);
    await D.ligneCorbeille(page, 'Bravo').getByRole('button', { name: 'Restaurer' }).click();
    await D.attendreTitres(page, ['Alpha', 'Charlie', 'Bravo']);
    await expect(D.panneauCorbeille(page)).toContainText('La corbeille est vide.');   // le panneau se rafraîchit tout seul
    expect(await D.corbeilleEnregistree(page)).toEqual([]);
  });

  test('restaurer remet l\'exercice dans son dossier d\'origine ; le dossier disparu : dans le premier chapitre', async ({ page, ouvrirAppli }) => {
    const etat: any = D.etatDonnees(['Gamme']);
    etat.instruments[0].categories[0].folders = [{ id: 'f-rythme', name: 'Rythme', folders: [], exercises: [] }];
    etat.settings = { trash: [
      D.entreeExercice('Va au dossier', 0, { parentFolderId: 'f-rythme', deletedAt: Date.now() - 2 }),
      D.entreeExercice('Dossier disparu', 0, { parentFolderId: 'f-inconnu', deletedAt: Date.now() - 3 }),
      D.entreeExercice('Espace disparu', 0, { instrumentId: 'esp-inconnu', parentFolderId: 'f-inconnu', deletedAt: Date.now() - 4 }),
    ] };
    await ouvrirAppli({ accueil: 'jamais', etat });
    await D.ouvrirCorbeille(page);
    for (const t of ['Va au dossier', 'Dossier disparu', 'Espace disparu']) await D.ligneCorbeille(page, t).getByRole('button', { name: 'Restaurer' }).click();
    await expect(D.panneauCorbeille(page)).toContainText('La corbeille est vide.');
    const e = await D.lireEtat(page);
    const ch = e.instruments[0].categories[0];
    expect(ch.folders[0].exercises.map((x: any) => x.title)).toEqual(['Va au dossier']);
    expect(ch.exercises.map((x: any) => x.title)).toEqual(['Gamme', 'Dossier disparu', 'Espace disparu']);
  });

  test('un dossier supprimé revient avec tous ses exercices, dans son dossier parent @critique', async ({ page, ouvrirAppli }) => {
    const etat: any = D.etatDonnees(['Gamme']);
    etat.instruments[0].categories[0].folders = [{ id: 'f-parent', name: 'Parent', folders: [], exercises: [] }];
    const entree: any = D.entreeDossier('Slap', ['Pouce', 'Pop'], 0, { parentFolderId: 'f-parent' });
    entree.data.folders = [{ id: 'f-pops', name: 'Pops', folders: [], exercises: [D.exoCorbeille('Pop simple')] }];
    etat.settings = { trash: [entree] };
    await ouvrirAppli({ accueil: 'jamais', etat });
    await D.ouvrirCorbeille(page);
    await D.ligneCorbeille(page, 'Dossier · Slap').getByRole('button', { name: 'Restaurer' }).click();
    await expect(D.panneauCorbeille(page)).toContainText('La corbeille est vide.');
    const parent = (await D.lireEtat(page)).instruments[0].categories[0].folders[0];
    expect(parent.folders.map((f: any) => f.name)).toEqual(['Slap']);
    expect(parent.folders[0].exercises.map((x: any) => x.title)).toEqual(['Pouce', 'Pop']);
    expect(parent.folders[0].folders[0].exercises.map((x: any) => x.title)).toEqual(['Pop simple']);
  });

  test('un dossier dont le parent n\'existe plus revient comme chapitre', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme'], { trash: [D.entreeDossier('Slap', ['Pouce'], 0, { parentFolderId: 'f-disparu' })] }) });
    await D.ouvrirCorbeille(page);
    await D.ligneCorbeille(page, 'Dossier · Slap').getByRole('button', { name: 'Restaurer' }).click();
    await expect(D.panneauCorbeille(page)).toContainText('La corbeille est vide.');
    expect((await D.lireEtat(page)).instruments[0].categories.map((c: any) => c.name)).toEqual(['Technique', 'Slap']);
  });

  test('un espace supprimé revient avec ses sessions, ses onglets et son planning À VENIR (pas le passé) et devient l\'espace actif @critique', async ({ page, ouvrirAppli }) => {
    const demain = new Date(Date.now() + 2 * 86_400_000).toLocaleDateString('sv-SE'), hier = new Date(Date.now() - 2 * 86_400_000).toLocaleDateString('sv-SE');
    const instrument = { id: 'esp-p', name: 'Piano', categories: [{ id: 'ch-p', name: 'Gammes', folders: [], exercises: [D.exoCorbeille('Do majeur')] }] };
    const entree = { id: 't1', type: 'instrument', data: instrument, deletedAt: Date.now(),
      sessions: [{ id: 'sp', name: 'S piano', instrumentId: 'esp-p', steps: [{ id: 'st', exerciseId: 'x-Do majeur', minutes: 5, note: '', hidden: [] }], tabIds: ['of'] }],
      sessionFolders: [{ id: 'of', name: 'Onglet piano', instrumentId: 'esp-p' }],
      plan: [{ id: 'p-futur', date: demain, sessionId: 'sp', instrumentId: 'esp-p' }, { id: 'p-passe', date: hier, sessionId: 'sp', instrumentId: 'esp-p' }] };
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme'], { trash: [entree] }) });
    await D.ouvrirCorbeille(page);
    await D.ligneCorbeille(page, 'Espace · Piano').getByRole('button', { name: 'Restaurer' }).click();
    await expect(D.panneauCorbeille(page)).toContainText('La corbeille est vide.');
    const e = await D.lireEtat(page);
    expect(e.instruments.map((i: any) => i.name)).toEqual(['Basse', 'Piano']);
    expect(e.activeInstrumentId).toBe('esp-p');
    expect(e.settings.guidedSessions.map((g: any) => [g.name, g.instrumentId, g.tabIds])).toEqual([['S piano', 'esp-p', ['of']]]);
    expect(e.settings.sessionFolders.map((f: any) => f.name)).toEqual(['Onglet piano']);
    expect(e.settings.sessionPlan.map((p: any) => p.id), 'seule la séance à venir revient').toEqual(['p-futur']);
  });

  test('une session supprimée revient avec son planning à venir et le dit ; sans son espace elle passe dans l\'espace actif @critique', async ({ page, ouvrirAppli }) => {
    const demain = new Date(Date.now() + 86_400_000).toLocaleDateString('sv-SE'), apres = new Date(Date.now() + 3 * 86_400_000).toLocaleDateString('sv-SE'), hier = new Date(Date.now() - 86_400_000).toLocaleDateString('sv-SE');
    const session = { id: 's1', name: 'Échauffement', instrumentId: 'esp-disparu', tabIds: ['onglet-disparu'], steps: [{ id: 'st', exerciseId: 'ex-gamme', minutes: 5, note: '', hidden: [] }] };
    const entree = { id: 't1', type: 'session', data: session, deletedAt: Date.now(), plan: [{ id: 'a', date: demain, sessionId: 's1', instrumentId: 'esp-disparu' }, { id: 'b', date: apres, sessionId: 's1', instrumentId: 'esp-disparu' }, { id: 'c', date: hier, sessionId: 's1', instrumentId: 'esp-disparu' }] };
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme'], { trash: [entree] }) });
    await D.ouvrirCorbeille(page);
    await D.surveillerMessages(page);
    await D.ligneCorbeille(page, 'Session guidée · Échauffement').getByRole('button', { name: 'Restaurer' }).click();
    await expect(D.panneauCorbeille(page)).toContainText('La corbeille est vide.');
    await expect.poll(async () => (await D.messagesVus(page)).join('|')).toContain('« Échauffement » restaurée, avec 2 séances au calendrier');
    const e = await D.lireEtat(page);
    expect(e.settings.guidedSessions.map((g: any) => [g.name, g.instrumentId, g.tabIds])).toEqual([['Échauffement', 'esp-0', []]]);
    expect(e.settings.sessionPlan.map((p: any) => p.id).sort()).toEqual(['a', 'b']);
  });

  test('restaurer puis « Annuler » : l\'élément retourne à la corbeille (la restauration fait partie de l\'historique)', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme'], { trash: [D.entreeExercice('Riff')] }) });
    await D.ouvrirCorbeille(page);
    await D.ligneCorbeille(page, 'Riff').getByRole('button', { name: 'Restaurer' }).click();
    await D.attendreTitres(page, ['Gamme', 'Riff']);
    await D.fermerPanneau(page);
    await D.annuler(page);
    await D.attendreTitres(page, ['Gamme']);
    expect((await D.corbeilleEnregistree(page)).map((t: any) => t.data.title)).toEqual(['Riff']);
  });

  test('l\'exercice restauré garde son identifiant : les sessions qui le citent le retrouvent', async ({ page, ouvrirAppli }) => {
    const session = { id: 's1', name: 'Ma séance', instrumentId: 'esp-0', steps: [{ id: 'st', exerciseId: 'x-Riff', minutes: 5, note: '', hidden: [] }] };
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme'], { guidedSessions: [session], trash: [D.entreeExercice('Riff')] }) });
    await D.ouvrirCorbeille(page);
    await D.ligneCorbeille(page, 'Riff').getByRole('button', { name: 'Restaurer' }).click();
    await D.attendreTitres(page, ['Gamme', 'Riff']);
    const e = await D.lireEtat(page);
    expect(e.instruments[0].categories[0].exercises[1].id).toBe('x-Riff');
    expect(e.settings.guidedSessions[0].steps[0].exerciseId).toBe('x-Riff');
  });
});

test.describe('Données : supprimer pour de bon @donnees', () => {
  test('« Supprimer définitivement » demande confirmation ; « Annuler » ne retire rien @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme'], { trash: [D.entreeExercice('Riff'), D.entreeExercice('Solo', 1)] }) });
    await D.ouvrirCorbeille(page);
    await D.ligneCorbeille(page, 'Riff').getByRole('button', { name: 'Supprimer définitivement' }).click();
    await expect(D.boite(page)).toContainText('Supprimer définitivement ?');
    await expect(D.boite(page)).toContainText('Cet élément ne pourra plus être récupéré.');
    await D.refuser(page);
    await D.attendreLibelles(page, ['Exercice · Riff', 'Exercice · Solo']);
    await D.ligneCorbeille(page, 'Riff').getByRole('button', { name: 'Supprimer définitivement' }).click();
    await D.confirmer(page, 'Supprimer');
    await D.attendreLibelles(page, ['Exercice · Solo']);
    expect((await D.corbeilleEnregistree(page)).map((t: any) => t.data.title)).toEqual(['Solo']);
  });

  test('si des sessions utilisent l\'exercice, la confirmation les nomme', async ({ page, ouvrirAppli }) => {
    const session = { id: 's1', name: 'Ma séance', instrumentId: 'esp-0', steps: [{ id: 'st', exerciseId: 'x-Riff', minutes: 5, note: '', hidden: [] }] };
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme'], { guidedSessions: [session], trash: [D.entreeExercice('Riff')] }) });
    await D.ouvrirCorbeille(page);
    await D.ligneCorbeille(page, 'Riff').getByRole('button', { name: 'Supprimer définitivement' }).click();
    await expect(D.boite(page)).toContainText('Utilisé dans 1 session : « Ma séance »');
    await expect(D.boite(page)).toContainText('Ces pas resteront « exercice supprimé » pour de bon.');
  });

  test('le contenu des fichiers et images de l\'élément est effacé de l\'appareil avec lui, pas avant @critique', async ({ page, ouvrirAppli }) => {
    const meta = (id: string, nom: string) => ({ id, name: nom, type: 'audio/mpeg', size: 4, addedAt: 1 });
    const trash = [D.entreeExercice('Avec fichiers', 0, {}, { files: [meta('f-1', 'boucle.mp3')], images: [meta('i-1', 'capture.png')] }), D.entreeExercice('Autre', 1, {}, { files: [meta('f-2', 'autre.mp3')] })];
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme'], { trash }) });
    for (const id of ['f-1', 'i-1', 'f-2']) await D.rangerOctets(page, id, [1, 2, 3, 4]);
    expect(await D.idsRanges(page), 'à la corbeille, le contenu reste').toEqual(['f-1', 'f-2', 'i-1']);
    await D.ouvrirCorbeille(page);
    await D.ligneCorbeille(page, 'Avec fichiers').getByRole('button', { name: 'Supprimer définitivement' }).click();
    await D.confirmer(page, 'Supprimer');
    await expect.poll(() => D.idsRanges(page)).toEqual(['f-2']);
  });

  test('restaurer ne touche pas au contenu des fichiers : il est toujours là', async ({ page, ouvrirAppli }) => {
    const trash = [D.entreeExercice('Avec fichier', 0, {}, { files: [{ id: 'f-1', name: 'boucle.mp3', type: 'audio/mpeg', size: 4, addedAt: 1 }] })];
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme'], { trash }) });
    await D.rangerOctets(page, 'f-1', [1, 2, 3, 4]);
    await D.ouvrirCorbeille(page);
    await D.ligneCorbeille(page, 'Avec fichier').getByRole('button', { name: 'Restaurer' }).click();
    await D.attendreTitres(page, ['Gamme', 'Avec fichier']);
    expect(await D.idsRanges(page)).toEqual(['f-1']);
  });

  test('un fichier qu\'une copie encore en bibliothèque utilise est gardé quand l\'original est supprimé pour de bon', async ({ page, ouvrirAppli }) => {
    const partage = { id: 'f-partage', name: 'boucle.mp3', type: 'audio/mpeg', size: 4, addedAt: 1 };
    const etat: any = D.etatDonnees([{ titre: 'Copie liée', extra: { files: [partage], linkId: 'lien-1' } }], { trash: [D.entreeExercice('Original', 0, {}, { files: [partage], linkId: 'lien-1' })] });
    await ouvrirAppli({ accueil: 'jamais', etat });
    await D.rangerOctets(page, 'f-partage', [1, 2, 3, 4]);
    await D.ouvrirCorbeille(page);
    await D.ligneCorbeille(page, 'Original').getByRole('button', { name: 'Supprimer définitivement' }).click();
    await D.confirmer(page, 'Supprimer');
    await expect(D.panneauCorbeille(page)).toContainText('La corbeille est vide.');
    expect(await D.idsRanges(page)).toEqual(['f-partage']);
  });

  test('« Vider la corbeille » demande confirmation, supprime tout et efface les contenus joints @critique', async ({ page, ouvrirAppli }) => {
    const trash = [D.entreeExercice('A', 0, {}, { files: [{ id: 'f-a', name: 'a.mp3', type: 'audio/mpeg', size: 4, addedAt: 1 }] }), D.entreeDossier('Dossier B', ['B1', 'B2'], 1), D.entreeExercice('C', 2)];
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme'], { trash }) });
    await D.rangerOctets(page, 'f-a', [1, 2, 3, 4]);
    await D.ouvrirCorbeille(page);
    await D.panneauCorbeille(page).getByRole('button', { name: 'Vider la corbeille' }).click();
    await expect(D.boite(page)).toContainText('Vider la corbeille ?');
    await expect(D.boite(page)).toContainText('Les 3 éléments seront supprimés définitivement.');
    await D.refuser(page);
    await expect(D.lignesCorbeille(page)).toHaveCount(3);
    await D.panneauCorbeille(page).getByRole('button', { name: 'Vider la corbeille' }).click();
    await D.confirmer(page, 'Vider');
    await expect(D.panneauCorbeille(page)).toContainText('La corbeille est vide.');
    await expect(D.panneauCorbeille(page).getByRole('button', { name: /Vider/ })).toHaveCount(0);
    expect(await D.corbeilleEnregistree(page)).toEqual([]);
    await expect.poll(() => D.idsRanges(page)).toEqual([]);
    expect(await D.titresEnregistres(page), 'la bibliothèque n\'est pas touchée').toEqual(['Gamme']);
  });

  // DO-06 : accord du pluriel dans les deux confirmations de vidage quand il n'y a qu'un élément.
  test('la confirmation de « Vider la corbeille » s\'accorde quand il n\'y a qu\'un élément', async ({ page, ouvrirAppli }) => {
    test.fail(true, 'DO-06 : « Les 1 élément seront supprimés définitivement » (pluriel pour un seul élément)');
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme'], { trash: [D.entreeExercice('A')] }) });
    await D.ouvrirCorbeille(page);
    await D.panneauCorbeille(page).getByRole('button', { name: 'Vider la corbeille' }).click();
    await expect(D.boite(page)).not.toContainText('Les 1 élément seront');
    await expect(D.boite(page)).toContainText(/Cet élément sera|1 élément sera/);
  });
});

test.describe('Données : vider les plus anciens @donnees', () => {
  const trash = () => [D.entreeExercice('Récent', 2), D.entreeExercice('Dix jours', 10), D.entreeExercice('Quarante jours', 40), D.entreeExercice('Cent jours', 100)];
  const ouvrirChoix = async (page: any) => { await D.ouvrirCorbeille(page); await D.panneauCorbeille(page).getByRole('button', { name: 'Vider les plus anciens…' }).click(); };

  test('propose 7, 30 et 90 jours avec le nombre d\'éléments concernés @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme'], { trash: trash() }) });
    await ouvrirChoix(page);
    await expect(D.boite(page)).toContainText('Choisis l\'ancienneté : seuls les éléments plus vieux que ça sont supprimés définitivement.');
    await expect(D.boite(page).getByRole('button')).toHaveText(['Annuler', 'De plus de 7 jours (3 éléments)', 'De plus de 30 jours (2 éléments)', 'De plus de 90 jours (1 élément)']);
  });

  test('un seuil qui viderait la même chose que le précédent n\'est pas proposé', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme'], { trash: [D.entreeExercice('Récent', 2), D.entreeExercice('Quarante jours', 40), D.entreeExercice('Cent jours', 100)] }) });
    await ouvrirChoix(page);
    await expect(D.boite(page).getByRole('button')).toHaveText(['Annuler', 'De plus de 7 jours (2 éléments)', 'De plus de 90 jours (1 élément)']);
  });

  test('« De plus de 30 jours » ne supprime que les éléments plus vieux, après confirmation @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme'], { trash: trash() }) });
    await ouvrirChoix(page);
    await D.boutonBoite(page, /De plus de 30 jours/).click();
    await expect(D.boite(page)).toContainText('Supprimer définitivement ?');
    await expect(D.boite(page)).toContainText('2 éléments mis à la corbeille il y a plus de 30 jours ne pourront plus être récupérés.');
    await D.refuser(page);
    await expect(D.lignesCorbeille(page)).toHaveCount(4);
    await ouvrirChoix(page);
    await D.boutonBoite(page, /De plus de 30 jours/).click();
    await D.confirmer(page, 'Supprimer');
    await D.attendreLibelles(page, ['Exercice · Récent', 'Exercice · Dix jours']);
    expect((await D.corbeilleEnregistree(page)).map((t: any) => t.data.title)).toEqual(['Récent', 'Dix jours']);
  });

  test('les contenus joints des éléments vidés sont effacés, ceux des éléments gardés restent', async ({ page, ouvrirAppli }) => {
    const m = (id: string) => ({ id, name: `${id}.mp3`, type: 'audio/mpeg', size: 4, addedAt: 1 });
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme'], { trash: [D.entreeExercice('Récent', 2, {}, { files: [m('f-recent')] }), D.entreeExercice('Vieux', 40, {}, { files: [m('f-vieux')] })] }) });
    await D.rangerOctets(page, 'f-recent', [1]); await D.rangerOctets(page, 'f-vieux', [2]);
    await ouvrirChoix(page);
    await D.boutonBoite(page, /De plus de 7 jours/).click();
    await D.confirmer(page, 'Supprimer');
    await expect.poll(() => D.idsRanges(page)).toEqual(['f-recent']);
  });

  test('rien d\'aussi ancien : un message le dit et rien n\'est supprimé', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme'], { trash: [D.entreeExercice('Récent', 2), D.entreeExercice('Hier', 1)] }) });
    await ouvrirChoix(page);
    await expect(D.message(page, 'Rien d\'aussi ancien dans la corbeille (le plus vieux date de moins de 7 jours).')).toBeVisible();
    await expect(D.boite(page)).toHaveCount(0);
    await expect(D.lignesCorbeille(page)).toHaveCount(2);
  });

  // DO-06 (suite) : la confirmation d'un seul élément ancien dit « 1 élément … ne pourront ».
  test('la confirmation d\'un seul élément ancien s\'accorde au singulier', async ({ page, ouvrirAppli }) => {
    test.fail(true, 'DO-06 : « 1 élément mis à la corbeille il y a plus de 7 jours ne pourront plus être récupérés » (verbe au pluriel pour un seul élément)');
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme'], { trash: [D.entreeExercice('Récent', 2), D.entreeExercice('Vieux', 40)] }) });
    await ouvrirChoix(page);
    await D.boutonBoite(page, /De plus de 7 jours/).click();
    await expect(D.boite(page)).not.toContainText('1 élément mis à la corbeille il y a plus de 7 jours ne pourront');
    await expect(D.boite(page)).toContainText(/ne pourra plus être récupéré\b/);
  });
});

test.describe('Données : limite de la corbeille @donnees', () => {
  test('au-delà de 50 éléments, le plus ancien part pour de bon avec son contenu joint @critique', async ({ page, ouvrirAppli }) => {
    const trash = Array.from({ length: 50 }, (_, i) => D.entreeExercice(`Ex ${i + 1}`, 0, { deletedAt: Date.now() - 1000 * (i + 1) },
      i === 49 ? { files: [{ id: 'f-plus-ancien', name: 'a.mp3', type: 'audio/mpeg', size: 4, addedAt: 1 }] } : {}));
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Alpha', 'Bravo'], { trash }) });
    await D.rangerOctets(page, 'f-plus-ancien', [1, 2, 3, 4]);
    await D.ouvrirTechnique(page);
    await actionExercice(page, D.fiche(page, 'Bravo'), 'Supprimer…');
    await D.confirmer(page, 'Supprimer');
    await D.attendreTitres(page, ['Alpha']);
    await expect.poll(async () => (await D.corbeilleEnregistree(page)).length).toBe(50);
    const titres = (await D.corbeilleEnregistree(page)).map((t: any) => t.data.title);
    expect(titres[0], 'le dernier supprimé est en tête').toBe('Bravo');
    expect(titres).not.toContain('Ex 50');
    expect(titres).toContain('Ex 49');
    await expect.poll(() => D.idsRanges(page), 'le contenu de l\'évincé est effacé').toEqual([]);
  });
});

test.describe('Données : rappel « pense à vider la corbeille » @donnees', () => {
  const aujourdhui = () => new Date().toLocaleDateString('sv-SE');
  const ouvrirApres4s = async (page: any, ouvrirAppli: any, etat: any, reglages: Record<string, string> = {}) => {
    await page.clock.install({ time: new Date() });
    await ouvrirAppli({ accueil: 'jamais', etat, reglages });
    await page.clock.runFor(4_500);
  };
  const rappel = (page: any, texte: string | RegExp = /La corbeille contient/) => D.message(page, texte);

  test('plus de 20 exercices à la corbeille : un message le dit, « Ouvrir » affiche la corbeille @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirApres4s(page, ouvrirAppli, D.etatDonnees(['Gamme'], { trash: D.corbeillePleine(21) }));
    await expect(rappel(page)).toHaveText(/La corbeille contient 21 exercices : pense à la vider\.Ouvrir/);
    await rappel(page).getByRole('button', { name: 'Ouvrir' }).click();
    await expect(D.panneauCorbeille(page)).toBeVisible();
    await expect(D.lignesCorbeille(page)).toHaveCount(21);
    expect(await page.evaluate((c) => localStorage.getItem(c), D.CLE_RAPPEL), 'le jour du rappel est retenu').toBe(aujourdhui());
  });

  test('20 exercices exactement : pas de rappel (le seuil est « plus de 20 »)', async ({ page, ouvrirAppli }) => {
    await ouvrirApres4s(page, ouvrirAppli, D.etatDonnees(['Gamme'], { trash: D.corbeillePleine(20) }));
    await expect(rappel(page)).toHaveCount(0);
    expect(await page.evaluate((c) => localStorage.getItem(c), D.CLE_RAPPEL)).toBeNull();
  });

  test('les exercices d\'un dossier et d\'un espace supprimés comptent, pas les sessions', async ({ page, ouvrirAppli }) => {
    const instrument = { id: 'esp-p', name: 'Piano', categories: [{ id: 'ch-p', name: 'Gammes', folders: [], exercises: Array.from({ length: 4 }, (_, i) => D.exoCorbeille(`Piano ${i}`)) }] };
    const trash = [
      D.entreeDossier('Gros dossier', Array.from({ length: 15 }, (_, i) => `D${i}`)),
      { id: 't-esp', type: 'instrument', data: instrument, sessions: [], sessionFolders: [], plan: [], deletedAt: Date.now() },
      D.entreeExercice('Seul'),
      ...Array.from({ length: 5 }, (_, i) => ({ id: `ts${i}`, type: 'session', data: { id: `s${i}`, name: `S${i}`, steps: [] }, plan: [], deletedAt: Date.now() })),
    ];
    await ouvrirApres4s(page, ouvrirAppli, D.etatDonnees(['Gamme'], { trash }));
    await expect(rappel(page, 'La corbeille contient 20 exercices')).toHaveCount(0);   // 15 + 4 + 1 = 20 : pas plus de 20 (les 5 sessions ne comptent pas)
    expect(await page.evaluate((c) => localStorage.getItem(c), D.CLE_RAPPEL)).toBeNull();
  });

  test('un exercice de plus dans un dossier supprimé suffit à déclencher le rappel', async ({ page, ouvrirAppli }) => {
    const trash = [D.entreeDossier('Gros dossier', Array.from({ length: 16 }, (_, i) => `D${i}`)), ...D.corbeillePleine(5)];
    await ouvrirApres4s(page, ouvrirAppli, D.etatDonnees(['Gamme'], { trash }));
    await expect(rappel(page, 'La corbeille contient 21 exercices : pense à la vider.')).toBeVisible();
  });

  test('un seul rappel par jour : le jour déjà noté, aucun message ; la veille, il revient', async ({ page, ouvrirAppli }) => {
    await ouvrirApres4s(page, ouvrirAppli, D.etatDonnees(['Gamme'], { trash: D.corbeillePleine(25) }), { [D.CLE_RAPPEL]: aujourdhui() });
    await expect(rappel(page)).toHaveCount(0);
    await page.evaluate((c) => localStorage.setItem(c, '2020-01-01'), D.CLE_RAPPEL);
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    await page.clock.runFor(4_500);
    await expect(rappel(page, 'La corbeille contient 25 exercices')).toBeVisible();
    expect(await page.evaluate((c) => localStorage.getItem(c), D.CLE_RAPPEL)).toBe(aujourdhui());
  });

  test('le rappel ne s\'affiche pas par-dessus une boîte de dialogue ouverte, et ne compte pas pour la journée', async ({ page, ouvrirAppli }) => {
    await page.clock.install({ time: new Date() });
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme'], { trash: D.corbeillePleine(22) }) });
    // une boîte s'ouvre avant les 4 secondes : Paramètres › Données › Importer avec un mauvais fichier
    await D.choisirPourImport(page, D.fichierJson('x.json', 'pas du json'));
    await expect(D.boite(page)).toContainText('Fichier invalide');
    await page.clock.runFor(4_500);
    await expect(rappel(page)).toHaveCount(0);
    expect(await page.evaluate((c) => localStorage.getItem(c), D.CLE_RAPPEL)).toBeNull();
  });
});
