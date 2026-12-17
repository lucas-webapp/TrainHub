// MODULE « donnees » — MIGRATIONS DE FORMAT. Observé en boîte noire (16/12/2026) : à chaque ouverture ET à chaque import, l'état est « normalisé » : les champs absents reçoivent leur valeur par défaut, les
// valeurs invalides sont remplacées ou retirées, les anciens formats sont convertis — sans rien perdre de ce que l'utilisateur a écrit. On pose un état dans l'ANCIEN format (dans la mémoire de
// l'appareil), on ouvre l'appli, puis on relit ce qu'elle en a fait par « Exporter » (qui donne l'état normalisé en mémoire, sans attendre une sauvegarde).
import { test, expect } from '../support/fixtures';
import * as D from './aide-donnees';

test.beforeEach(async ({ page }) => { await D.figerHorloge(page); });   // jamais l'heure réelle : voir `MIDI`

const exo = (id: string, titre: string, extra: Record<string, unknown> = {}) => ({ id, title: titre, notes: '', ...extra });
const chap = (id: string, nom: string, exercises: unknown[] = [], extra: Record<string, unknown> = {}) => ({ id, name: nom, exercises, ...extra });
const espace = (id: string, nom: string, categories: unknown[]) => ({ id, name: nom, categories });
/** Ouvre l'appli sur un état ancien et rend ce que l'export en dit. */
async function normalise(page: any, ouvrirAppli: any, ancien: unknown) {
  await ouvrirAppli({ accueil: 'jamais', etat: ancien });
  return (await D.exporterJson(page)).json;
}
const premier = (j: any) => j.instruments[0];

test.describe('Données : exercices et dossiers d\'un ancien format @donnees', () => {
  test('les champs absents d\'un exercice reçoivent leur valeur par défaut, le texte écrit est conservé @critique', async ({ page, ouvrirAppli }) => {
    const j = await normalise(page, ouvrirAppli, { instruments: [espace('a', 'Basse', [chap('c1', 'Technique', [exo('e1', 'Gamme', { notes: 'ma note', fixedNotes: undefined })])])], activeInstrumentId: 'a' });
    const e = premier(j).categories[0].exercises[0];
    expect(e).toMatchObject({ id: 'e1', title: 'Gamme', notes: 'ma note', links: [], files: [], images: [], metronome: null, notesArchive: [], noteDates: [], fixedNotes: '', favorite: false, archived: false });
    expect(premier(j).categories[0].folders).toEqual([]);
  });

  test('les liens d\'avant les identifiants en reçoivent un ; le lien « mis en avant » qui n\'existe plus est oublié', async ({ page, ouvrirAppli }) => {
    const j = await normalise(page, ouvrirAppli, { instruments: [espace('a', 'Basse', [chap('c1', 'Technique', [
      exo('e1', 'A', { links: [{ label: 'Site', url: 'https://exemple.fr' }, { id: 'garde', label: 'Autre', url: 'https://autre.fr' }], pinnedLinkId: 'disparu' }),
      exo('e2', 'B', { links: [{ id: 'l1', label: 'Un', url: 'https://un.fr' }], pinnedLinkId: 'l1' }),
    ])])], activeInstrumentId: 'a' });
    const [a, b] = premier(j).categories[0].exercises;
    expect(a.links.map((l: any) => l.label)).toEqual(['Site', 'Autre']);
    expect(a.links[0].id).toEqual(expect.any(String));
    expect(a.links[0].id.length).toBeGreaterThan(3);
    expect(a.links[1].id).toBe('garde');
    expect(a.pinnedLinkId).toBeNull();
    expect(b.pinnedLinkId).toBe('l1');
  });

  test('les champs d\'un ancien format sont retirés ou corrigés : étiquettes supprimées, booléens invalides, archives de notes sans texte', async ({ page, ouvrirAppli }) => {
    const j = await normalise(page, ouvrirAppli, { instruments: [espace('a', 'Basse', [chap('c1', 'Technique', [
      exo('e1', 'Ancien', { tags: ['rapide'], favorite: 'oui', archived: 1, tempoGoal: 'non', inProgress: 'si', linkId: '', notesArchive: [{ d: '2026-01-01', t: 'texte gardé' }, { d: '2026-01-02' }, null, 'x'], noteDates: 'pas une liste', metronome: 'faux', links: 'aucun' }),
    ])])], activeInstrumentId: 'a' });
    const e = premier(j).categories[0].exercises[0];
    expect(e.tags).toBeUndefined();
    expect(e).toMatchObject({ favorite: false, archived: false, notesArchive: [{ d: '2026-01-01', t: 'texte gardé' }], noteDates: [], metronome: null, links: [] });
    for (const champ of ['tempoGoal', 'inProgress', 'linkId']) expect(e[champ], champ).toBeUndefined();
  });

  test('les valeurs valides sont conservées telles quelles (favori, archive, objectif tempo, « en cours », lien)', async ({ page, ouvrirAppli }) => {
    const j = await normalise(page, ouvrirAppli, { instruments: [espace('a', 'Basse', [chap('c1', 'Technique', [exo('e1', 'Bon', { favorite: true, archived: true, tempoGoal: false, inProgress: true, linkId: 'L' })])])], activeInstrumentId: 'a' });
    expect(premier(j).categories[0].exercises[0]).toMatchObject({ favorite: true, archived: true, tempoGoal: false, inProgress: true, linkId: 'L' });
  });

  test('les sous-dossiers sans liste d\'exercices ou de dossiers, et une note de dossier vide, sont complétés', async ({ page, ouvrirAppli }) => {
    const j = await normalise(page, ouvrirAppli, { instruments: [espace('a', 'Basse', [chap('c1', 'Technique', [], { note: '   ', folders: [{ id: 'f1', name: 'Rythme', note: 'rappel' }, { id: 'f2', name: 'Vide', note: 5, folders: [{ id: 'f3', name: 'Petit' }] }] })])], activeInstrumentId: 'a' });
    const ch = premier(j).categories[0];
    expect(ch.note).toBeUndefined();
    expect(ch.folders[0]).toMatchObject({ name: 'Rythme', note: 'rappel', folders: [], exercises: [] });
    expect(ch.folders[1].note).toBeUndefined();
    expect(ch.folders[1].folders[0]).toMatchObject({ name: 'Petit', folders: [], exercises: [] });
  });

  test('les chapitres sans couleur en reçoivent une, chacun la sienne ; une couleur choisie est conservée', async ({ page, ouvrirAppli }) => {
    const j = await normalise(page, ouvrirAppli, { instruments: [espace('a', 'Basse', [chap('c1', 'Un'), chap('c2', 'Deux'), chap('c3', 'Trois', [], { color: '#123456' })])], activeInstrumentId: 'a' });
    const [c1, c2, c3] = premier(j).categories;
    expect(c1.color).toBe('#00e676');
    expect(c2.color).toBe('#a259ff');
    expect(c3.color).toBe('#123456');
  });

  test('un espace sans chapitres reçoit une liste vide, et l\'ordre d\'affichage des chapitres est complété (favoris et archivés en tête)', async ({ page, ouvrirAppli }) => {
    const j = await normalise(page, ouvrirAppli, { instruments: [{ id: 'a', name: 'Basse' }, espace('b', 'Piano', [chap('c1', 'Un'), chap('c2', 'Deux')])], activeInstrumentId: 'a' });
    expect(j.instruments[0].categories).toEqual([]);
    expect(j.instruments[1].pinnedOrder).toEqual(['__favorites__', '__archived__', 'c1', 'c2']);
  });

  test('l\'ordre d\'affichage enregistré est nettoyé : les chapitres disparus sont retirés, les nouveaux ajoutés à la fin', async ({ page, ouvrirAppli }) => {
    const e = espace('a', 'Basse', [chap('c1', 'Un'), chap('c2', 'Deux'), chap('c3', 'Trois')]);
    (e as any).pinnedOrder = ['c3', 'disparu', '__archived__', 'c1'];
    const j = await normalise(page, ouvrirAppli, { instruments: [e], activeInstrumentId: 'a' });
    expect(premier(j).pinnedOrder).toEqual(['c3', '__archived__', 'c1', '__favorites__', 'c2']);
  });
});

test.describe('Données : réglages d\'un ancien format @donnees', () => {
  test('sans aucun réglage : les valeurs par défaut des préférences, de l\'apparence, de la corbeille et des sessions @critique', async ({ page, ouvrirAppli }) => {
    const j = await normalise(page, ouvrirAppli, { instruments: [espace('a', 'Basse', [chap('c1', 'Technique')])], activeInstrumentId: 'a' });
    expect(j.settings.prefs).toMatchObject({ tempoStep: 10, defaultMinutes: 5, freeStartSec: 10, freeIdleMin: 15, freeChangeInPause: 'remind', metroFollowEx: true, cloudBudgetMB: 800, bellLeadSec: 10, miniMode: 'auto', noteNames: 'letters', pauseOnHidden: false });
    expect(j.settings.appearance).toMatchObject({ colorScheme: 'flashy', metronomePosition: 'center', metronomeSize: 'medium', treeFontScale: 1, mainLayout: 'vertical', treeCounts: true, density: 'comfortable' });
    expect(j.settings).toMatchObject({ trash: [], guidedSessions: [], sessionPlan: [], sessionFolders: [], gsTabOrder: {}, statsRules: { alias: {}, chapterOf: {}, resolved: {}, movePolicy: 'ask', since: '' } });
    expect(j.settings.metronome).toMatchObject({ bpm: 100, volume: 0.8, sound: 'click', beatsPerMeasure: 4, subdivision: 1 });
  });

  test('des préférences invalides sont remplacées par leur valeur par défaut, des préférences valides sont gardées', async ({ page, ouvrirAppli }) => {
    const j = await normalise(page, ouvrirAppli, { instruments: [espace('a', 'Basse', [chap('c1', 'Technique')])], activeInstrumentId: 'a',
      settings: { prefs: { tempoStep: 7, defaultMinutes: 20, freeStartSec: '10', freeIdleMin: 60, freeChangeInPause: 'jamais', metroFollowEx: false, cloudBudgetMB: 123, bellLeadSec: 30, miniMode: 'window', noteNames: 'solfege', pauseOnHidden: 'oui' } } });
    expect(j.settings.prefs).toMatchObject({ tempoStep: 10, defaultMinutes: 20, freeStartSec: 10, freeIdleMin: 60, freeChangeInPause: 'remind', metroFollowEx: false, cloudBudgetMB: 800, bellLeadSec: 30, miniMode: 'window', noteNames: 'solfege', pauseOnHidden: false });
  });

  for (const [ancien, attendu] of [['default', 'flashy'], ['contraste', 'flashy'], ['pastel', 'pale'], ['inconnu', 'flashy']] as const) {
    test(`l'apparence : le jeu de couleurs « ${ancien} » devient « ${attendu} », les autres valeurs inconnues reviennent au défaut`, async ({ page, ouvrirAppli }) => {
      const j = await normalise(page, ouvrirAppli, { instruments: [espace('a', 'Basse', [chap('c1', 'Technique')])], activeInstrumentId: 'a', settings: { appearance: { colorScheme: ancien, density: 'enorme', treeFontScale: 2, metronomePosition: 'ailleurs', treeCounts: false } } });
      expect(j.settings.appearance).toMatchObject({ colorScheme: attendu, density: 'comfortable', treeFontScale: 1, metronomePosition: 'center', treeCounts: false });
    });
  }

  test('le métronome : tempo, volume et timbre hors limites sont corrigés ; l\'ancienne « cloche » devient « marimba »', async ({ page, ouvrirAppli }) => {
    const j = await normalise(page, ouvrirAppli, { instruments: [espace('a', 'Basse', [chap('c1', 'Technique')])], activeInstrumentId: 'a', settings: { metronome: { bpm: 999, volume: 3, sound: 'bell', beatsPerMeasure: 20, subdivision: 7 } } });
    expect(j.settings.metronome).toMatchObject({ bpm: 100, volume: 0.8, sound: 'marimba', beatsPerMeasure: 4, subdivision: 1 });
  });

  test('le métronome : l\'ancien format d\'accents (un par temps) devient un motif par pas, avec le tempo arrondi', async ({ page, ouvrirAppli }) => {
    const j = await normalise(page, ouvrirAppli, { instruments: [espace('a', 'Basse', [chap('c1', 'Technique')])], activeInstrumentId: 'a', settings: { metronome: { bpm: 120.6, volume: 0.5, sound: 'wood', beatsPerMeasure: 3, subdivision: 2, accents: [2, 1, 0] } } });
    expect(j.settings.metronome).toMatchObject({ bpm: 121, volume: 0.5, sound: 'wood', beatsPerMeasure: 3, subdivision: 2, pattern: [2, 0, 1, 0, 0, 0] });
    expect(j.settings.metronome.accents).toBeUndefined();
  });

  test('le tempo progressif : un ancien réglage « en mesures » est remplacé une fois par +1 toutes les 15 s', async ({ page, ouvrirAppli }) => {
    const j = await normalise(page, ouvrirAppli, { instruments: [espace('a', 'Basse', [chap('c1', 'Technique')])], activeInstrumentId: 'a', settings: { metronome: { progressive: { enabled: true, everyMeasures: 4, incrementBpm: 5 } } } });
    expect(j.settings.metronome.progressive).toMatchObject({ enabled: true, incrementBpm: 1, everySeconds: 15, version: 3 });
    expect(j.settings.metronome.progressive.everyMeasures).toBeUndefined();
  });

  test('le passage de 20 s à 15 s n\'a lieu qu\'une fois : un état déjà migré garde ses 20 s', async ({ page, ouvrirAppli }) => {
    const j = await normalise(page, ouvrirAppli, { instruments: [espace('a', 'Basse', [chap('c1', 'Technique')])], activeInstrumentId: 'a', settings: { progDelay15: true, metronome: { progressive: { enabled: true, version: 3, everySeconds: 20 } } } });
    expect(j.settings.metronome.progressive).toMatchObject({ everySeconds: 20 });
  });

  test('un état d\'avant ce passage : la durée de 20 s devient 15 s (le réglage est ensuite marqué comme fait)', async ({ page, ouvrirAppli }) => {
    const j = await normalise(page, ouvrirAppli, { instruments: [espace('a', 'Basse', [chap('c1', 'Technique')])], activeInstrumentId: 'a', settings: { metronome: { progressive: { enabled: true, version: 3, everySeconds: 20 } } } });
    expect(j.settings.metronome.progressive).toMatchObject({ everySeconds: 15 });
    expect(j.settings.progDelay15).toBe(true);
  });

  test('le tempo progressif monte toujours de 1 BPM ; l\'arrêt au seuil automatique et l\'ancien mode « Entraînement » sont retirés', async ({ page, ouvrirAppli }) => {
    const j = await normalise(page, ouvrirAppli, { instruments: [espace('a', 'Basse', [chap('c1', 'Technique')])], activeInstrumentId: 'a', settings: { progDelay15: true, metronome: { progressive: { enabled: true, version: 3, incrementBpm: 5, everySeconds: 30, limitBpm: 140, stopAtLimit: true, stagesMode: true, stages: [{ inc: 4, every: 10, until: 120 }, null, { inc: 2, every: 700, until: 20 }] }, training: { enabled: true } } } });
    const p = j.settings.metronome.progressive;
    expect(p).toMatchObject({ enabled: true, incrementBpm: 1, everySeconds: 30, stopAtLimit: false, stagesMode: true, limitBpm: 0 });
    expect(p.stages, 'paliers : +1 chacun, durée entre 1 et 600 s, seuil entre 30 et 300 BPM').toEqual([{ inc: 1, every: 10, until: 120 }, { inc: 1, every: 600, until: 30 }]);
    expect(j.settings.metronome.training.enabled).toBe(false);
  });

  test('les chapitres vides aux noms d\'origine des espaces autres que « Basse » sont retirés une fois ; ceux qui contiennent quelque chose ou ont un autre nom restent @critique', async ({ page, ouvrirAppli }) => {
    const j = await normalise(page, ouvrirAppli, { instruments: [
      espace('a', 'Basse', [chap('b1', 'Technique'), chap('b2', 'Gammes')]),
      espace('g', 'Guitare', [chap('g1', 'Technique'), chap('g2', 'Mes trucs'), chap('g3', 'Gammes', [exo('x', 'Un exercice')]), chap('g4', 'Improvisation', [], { folders: [{ id: 'f', name: 'Sous-dossier', folders: [], exercises: [] }] }), chap('g5', 'Jeu en groupe')]),
    ], activeInstrumentId: 'a' });
    expect(j.instruments[0].categories.map((c: any) => c.name), 'l\'espace « Basse » n\'est pas touché').toEqual(['Technique', 'Gammes']);
    expect(j.instruments[1].categories.map((c: any) => c.name)).toEqual(['Mes trucs', 'Gammes', 'Improvisation']);
    expect(j.settings.emptyDefaultFoldersPruned).toBe(true);
  });

  test('une fois le ménage fait, un chapitre vide aux noms d\'origine n\'est plus retiré', async ({ page, ouvrirAppli }) => {
    const j = await normalise(page, ouvrirAppli, { instruments: [espace('a', 'Basse', [chap('b1', 'Technique')]), espace('g', 'Guitare', [chap('g1', 'Technique'), chap('g2', 'Gammes')])], activeInstrumentId: 'a', settings: { emptyDefaultFoldersPruned: true } });
    expect(j.instruments[1].categories.map((c: any) => c.name)).toEqual(['Technique', 'Gammes']);
  });

  test('les règles de statistiques abîmées sont remises à zéro : politique inconnue → « ask », début invalide → vide', async ({ page, ouvrirAppli }) => {
    const j = await normalise(page, ouvrirAppli, { instruments: [espace('a', 'Basse', [chap('c1', 'Technique')])], activeInstrumentId: 'a', settings: { statsRules: { alias: 'x', chapterOf: { e1: 'c1' }, resolved: null, movePolicy: 'follow', since: 'hier' } } });
    expect(j.settings.statsRules).toEqual({ alias: {}, chapterOf: { e1: 'c1' }, resolved: {}, movePolicy: 'follow', since: '' });
  });

  test('une corbeille ou une liste de sessions qui n\'est pas une liste est ramenée à une liste vide', async ({ page, ouvrirAppli }) => {
    const j = await normalise(page, ouvrirAppli, { instruments: [espace('a', 'Basse', [chap('c1', 'Technique')])], activeInstrumentId: 'a', settings: { trash: 'plein', guidedSessions: {}, sessionPlan: 3, sessionFolders: null } });
    expect(j.settings).toMatchObject({ trash: [], guidedSessions: [], sessionPlan: [], sessionFolders: [] });
  });
});

test.describe('Données : sessions et planning d\'un ancien format @donnees', () => {
  const demain = () => D.jourParis(D.MIDI + 86_400_000);
  const hier = () => D.jourParis(D.MIDI - 86_400_000);
  const base = (settings: Record<string, unknown>) => ({ instruments: [espace('a', 'Basse', [chap('c1', 'Technique', [exo('e1', 'Un')])]), espace('b', 'Piano', [chap('c2', 'Gammes', [exo('e2', 'Deux'), exo('e3', 'Trois')])])], activeInstrumentId: 'a', settings });

  test('une session sans identifiant, sans nom ou à pas incomplets est complétée sans rien perdre @critique', async ({ page, ouvrirAppli }) => {
    const j = await normalise(page, ouvrirAppli, base({ guidedSessions: [{ instrumentId: 'a', name: '   ', steps: [{ exerciseId: 'e1', minutes: 'beaucoup' }, { id: 'p2', exerciseId: 'e1', minutes: -4, note: 7, hidden: 'tout' }, { id: 'p3', exerciseId: 'e1', minutes: 12.5, note: 'à garder', hidden: ['link:x'], dice: 'faux' }] }] }));
    const [s] = j.settings.guidedSessions;
    expect(s.id).toEqual(expect.any(String));
    expect(s.name).toBe('Session guidée');
    expect(s.steps.map((p: any) => p.minutes)).toEqual([5, 5, 12.5]);
    expect(s.steps[0].id).toEqual(expect.any(String));
    expect(s.steps.map((p: any) => p.note)).toEqual(['', '', 'à garder']);
    expect(s.steps.map((p: any) => p.hidden)).toEqual([[], [], ['link:x']]);
    expect(s.steps[2].dice).toBeUndefined();
  });

  test('la note d\'une session est arrondie entre 1 et 5 (sinon retirée), son commentaire rogné et limité à 500 caractères', async ({ page, ouvrirAppli }) => {
    const j = await normalise(page, ouvrirAppli, base({ guidedSessions: [
      { id: 's1', name: 'A', instrumentId: 'a', rating: 3.6, comment: `  ${'x'.repeat(600)}  `, steps: [] },
      { id: 's2', name: 'B', instrumentId: 'a', rating: 9, comment: '   ', steps: [] },
      { id: 's3', name: 'C', instrumentId: 'a', rating: 'bien', comment: 12, steps: [] },
    ] }));
    const [a, b, c] = j.settings.guidedSessions;
    expect(a.rating).toBe(4);
    expect(a.comment).toBe('x'.repeat(500));
    for (const s of [b, c]) { expect(s.rating).toBeUndefined(); expect(s.comment).toBeUndefined(); }
  });

  test('l\'ancien « dossier » d\'une session devient un onglet ; les onglets qui n\'existent plus sont retirés, sans doublon', async ({ page, ouvrirAppli }) => {
    const j = await normalise(page, ouvrirAppli, base({
      sessionFolders: [{ id: 'f1', name: 'Échauffements', instrumentId: 'a' }, { id: 'f2', name: 'Concert', instrumentId: 'a' }, 'abîmé', { id: 'f3' }],
      guidedSessions: [{ id: 's1', name: 'A', instrumentId: 'a', folderId: 'f1', steps: [] }, { id: 's2', name: 'B', instrumentId: 'a', tabIds: ['f2', 'f2', 'f1', 'disparu'], steps: [] }, { id: 's3', name: 'C', instrumentId: 'a', folderId: 'f2', tabIds: ['f2'], steps: [] }],
    }));
    expect(j.settings.sessionFolders.map((f: any) => [f.name, f.collapsed])).toEqual([['Échauffements', false], ['Concert', false]]);
    const [a, b, c] = j.settings.guidedSessions;
    expect(a.tabIds).toEqual(['f1']);
    expect(a.folderId).toBeUndefined();
    expect(b.tabIds).toEqual(['f2', 'f1']);
    expect(c.tabIds).toEqual(['f2']);
  });

  test('une session sans espace reconnu est rattachée à l\'espace qui contient le plus de ses exercices, à défaut au premier', async ({ page, ouvrirAppli }) => {
    const j = await normalise(page, ouvrirAppli, base({ guidedSessions: [
      { id: 's1', name: 'Surtout piano', steps: [{ id: 'p1', exerciseId: 'e2', minutes: 5 }, { id: 'p2', exerciseId: 'e3', minutes: 5 }, { id: 'p3', exerciseId: 'e1', minutes: 5 }] },
      { id: 's2', name: 'Espace disparu', instrumentId: 'disparu', steps: [{ id: 'p4', exerciseId: 'e3', minutes: 5 }] },
      { id: 's3', name: 'Rien de connu', steps: [{ id: 'p5', exerciseId: 'inconnu', minutes: 5 }] },
      { id: 's4', name: 'Déjà rangée', instrumentId: 'b', steps: [{ id: 'p6', exerciseId: 'e1', minutes: 5 }] },
    ] }));
    expect(j.settings.guidedSessions.map((s: any) => s.instrumentId)).toEqual(['b', 'b', 'a', 'b']);
  });

  test('le planning : une date invalide, un jour passé ou une séance sans session sont retirés ; les identifiants manquants sont ajoutés @critique', async ({ page, ouvrirAppli }) => {
    const j = await normalise(page, ouvrirAppli, base({
      guidedSessions: [{ id: 's1', name: 'A', instrumentId: 'a', steps: [] }],
      sessionPlan: [{ date: demain(), sessionId: 's1', instrumentId: 'a' }, { id: 'garde', date: demain(), sessionId: 's1', instrumentId: 'a' }, { id: 'passe', date: hier(), sessionId: 's1' }, { id: 'mauvaise', date: '12/05/2027', sessionId: 's1' }, { id: 'sans', date: demain() }, null, 'x'],
    }));
    expect(j.settings.sessionPlan.map((p: any) => p.id)).toEqual([expect.any(String), 'garde']);
    expect(j.settings.sessionPlan[0].id.length).toBeGreaterThan(3);
  });

  test('une session « éphémère » (programmée pour un jour) sans date devient ordinaire ; sans séance au planning, elle disparaît', async ({ page, ouvrirAppli }) => {
    const j = await normalise(page, ouvrirAppli, base({
      guidedSessions: [
        { id: 'eph-ok', name: 'Pour demain', instrumentId: 'a', ephemeral: true, date: demain(), steps: [] },
        { id: 'eph-orpheline', name: 'Orpheline', instrumentId: 'a', ephemeral: true, date: demain(), steps: [] },
        { id: 'eph-sans-date', name: 'Sans date', instrumentId: 'a', ephemeral: true, steps: [] },
        { id: 'ordinaire', name: 'Ordinaire', instrumentId: 'a', date: '2027-01-01', steps: [] },
      ],
      sessionPlan: [{ id: 'p1', date: demain(), sessionId: 'eph-ok', instrumentId: 'a' }],
    }));
    expect(j.settings.guidedSessions.map((s: any) => [s.id, !!s.ephemeral, s.date])).toEqual([['eph-ok', true, demain()], ['eph-sans-date', false, undefined], ['ordinaire', false, undefined]]);
  });
});

test.describe('Données : journal des séances d\'un ancien format @donnees', () => {
  const t = (iso: string) => new Date(iso).getTime();

  test('l\'ancien journal rangé dans les réglages est recueilli par mois, puis retiré de l\'état @critique', async ({ page, ouvrirAppli }) => {
    const ancien: any = { instruments: [espace('a', 'Basse', [chap('c1', 'Technique')])], activeInstrumentId: 'a', settings: { sessionLog: [
      D.seance('s-oct', t('2026-10-04T18:00:00+02:00')), D.seance('s-nov', t('2026-11-09T18:00:00+01:00')), { id: 's-vieille', instrumentId: 'a', endedAt: t('2026-09-30T23:30:00+02:00'), totalSec: 300, steps: [] },
    ] } };
    await ouvrirAppli({ accueil: 'jamais', etat: ancien });
    await expect.poll(async () => Object.keys(await D.journalEnregistre(page)).sort()).toEqual(['2026-09', '2026-10', '2026-11']);
    const f = await D.exporterJson(page);
    expect(f.json.settings.sessionLog.map((r: any) => r.id).sort(), 'l\'export le remet en un seul journal').toEqual(['s-nov', 's-oct', 's-vieille']);
  });

  test('le chapitre d\'un ancien pas de séance est retrouvé tant que le nom est resté le même', async ({ page, ouvrirAppli }) => {
    const reglages = D.moisJournal('2026-11', [
      { ...D.seance('r1', t('2026-11-09T18:00:00+01:00')), steps: [{ sid: 's1', exerciseId: 'ex-gamme', title: 'Gamme', chapterName: 'Technique', actualSec: 300 }, { sid: 's2', exerciseId: 'ex-gamme', title: 'Gamme', chapterName: 'Ancien nom', actualSec: 300 }, { sid: 's3', exerciseId: 'ex-supprime', title: 'Supprimé', chapterName: 'Technique', actualSec: 300 }] },
    ]);
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']), reglages });
    await expect.poll(async () => (await D.journalEnregistre(page))['2026-11'].records[0].steps[0].chapterId).toBe('ch-0');
    const pas = (await D.journalEnregistre(page))['2026-11'].records[0].steps;
    expect(pas.map((p: any) => p.chapterId)).toEqual(['ch-0', undefined, undefined]);
  });

  test('un lot du journal à l\'ancien format (sans liste « deleted », sans séances, mois mal nommé) est lu sans erreur et sans effacer les bons mois', async ({ page, ouvrirAppli }) => {
    const reglages = {
      ...D.moisJournal('2026-11', [D.seance('bonne', t('2026-11-09T18:00:00+01:00'))]),
      'trainhub.log.2026-09': JSON.stringify({ pas: 'un lot' }),
      'trainhub.log.mauvais-nom': JSON.stringify({ records: [D.seance('x', 1)] }),
      'trainhub.log.2026-08': JSON.stringify({ records: [D.seance('sans-liste-deleted', t('2026-08-09T18:00:00+02:00'))] }),
    };
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']), reglages });
    const f = await D.exporterJson(page);
    expect(f.json.settings.sessionLog.map((r: any) => r.id).sort()).toEqual(['bonne', 'sans-liste-deleted']);
  });
});

test.describe('Données : mémoire locale d\'un ancien format @donnees', () => {
  test('l\'espace actif inconnu : le premier espace est affiché', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: { instruments: [espace('a', 'Basse', [chap('c1', 'Technique', [exo('e1', 'Un')])]), espace('b', 'Piano', [chap('c2', 'Gammes', [exo('e2', 'Deux')])])], activeInstrumentId: 'disparu' } });
    await D.ouvrirChapitre(page, 'Technique');
    await expect(page.locator('#folder-container .exercise-title').first()).toHaveValue('Un');
  });
});
