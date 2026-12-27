// MODULE « donnees » — SAUVEGARDES DE SECOURS (Paramètres › Données › Sauvegarde › Sauvegardes de secours). Observé en boîte noire (16/12/2026) : filet de sécurité propre à l'appareil
// (`trainhub.backups.v1`, 12 instantanés au plus, du plus ancien au plus récent dans la mémoire, le plus récent EN HAUT du panneau). Chaque ligne dit quand (« aujourd'hui à 08:00 », « hier », « il y a 3 j »,
// « 05/11 », avec l'année si ce n'est pas la même), pourquoi et combien d'exercices ; « Télécharger » donne le JSON de l'instantané, « Restaurer » le remet en place après confirmation, en gardant
// d'abord un instantané de l'état actuel (« Avant restauration d'une sauvegarde de secours »). Les instantanés pris avant un import et avant la transformation d'un chapitre en morceaux sont éprouvés
// ici (import) et dans `morceaux/transformer.spec.ts` ; ceux de la synchro sont éprouvés par `synchro/conflit.spec.ts`.
import { test, expect } from '../support/fixtures';
import * as D from './aide-donnees';

test.beforeEach(async ({ page }) => { await D.figerHorloge(page); });   // jamais l'heure réelle : voir `MIDI`

const t = (iso: string) => new Date(iso).getTime();
const avant = (nom: string, titres: string[], at: number, raison = 'Avant import d\'un fichier JSON') => D.secours(D.etatDonnees(titres), raison, 0, titres.length, at);

test.describe('Données : sauvegardes de secours @donnees', () => {
  test('sans instantané, le panneau le dit et se ferme avec « Fermer » @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']) });
    await D.ouvrirSecours(page);
    await expect(D.panneauSecours(page)).toContainText('Sauvegardes de secours (sur cet appareil)');
    await expect(D.panneauSecours(page)).toContainText('Aucune sauvegarde de secours pour l\'instant.');
    await expect(D.lignesSecours(page)).toHaveCount(0);
    await D.panneauSecours(page).getByRole('button', { name: 'Fermer' }).click();
    await expect(D.panneauSecours(page)).toHaveCount(0);
  });

  test('chaque instantané affiche quand, pourquoi et combien d\'exercices ; le plus récent est en haut @critique', async ({ page, ouvrirAppli }) => {
    await page.clock.install({ time: D.MAINT });
    const liste = [
      avant('a', ['A'], t('2025-12-01T10:00:00+01:00'), 'Version cloud sur le point d\'être remplacée'),
      avant('b', ['A', 'B'], t('2026-11-05T09:00:00+01:00'), 'Avant remplacement par une version reçue d\'un autre appareil'),
      avant('c', ['A', 'B', 'C'], t('2026-11-22T10:00:00+01:00')),
      avant('d', ['A'], t('2026-11-24T10:00:00+01:00'), 'Avant restauration d\'une sauvegarde de secours'),
      avant('e', ['A', 'B', 'C', 'D'], t('2026-11-25T08:00:00+01:00'), 'Avant transformation de « Chansons » en chapitre de morceaux'),
    ];
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Actuel']), reglages: D.reglageSecours(...liste) });
    await D.ouvrirSecours(page);
    await expect(D.lignesSecours(page)).toHaveCount(5);
    const quand = await D.lignesSecours(page).locator('.backups-when').allInnerTexts();
    const motif = await D.lignesSecours(page).locator('.backups-reason').allInnerTexts();
    expect(quand).toEqual(['aujourd\'hui à 08:00', 'hier', 'il y a 3 j', '05/11', '01/12/2025']);
    expect(motif).toEqual([
      'Avant transformation de « Chansons » en chapitre de morceaux · 4 exercice(s)',
      'Avant restauration d\'une sauvegarde de secours · 1 exercice(s)',
      'Avant import d\'un fichier JSON · 3 exercice(s)',
      'Avant remplacement par une version reçue d\'un autre appareil · 2 exercice(s)',
      'Version cloud sur le point d\'être remplacée · 1 exercice(s)',
    ]);
    await expect(D.lignesSecours(page).first().getByRole('button')).toHaveText(['Télécharger', 'Restaurer']);
  });

  test('« Télécharger » donne le JSON de l\'instantané, nommé d\'après sa date en millisecondes', async ({ page, ouvrirAppli }) => {
    const at = t('2026-11-20T18:30:00+01:00');
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Actuel']), reglages: D.reglageSecours(avant('x', ['Avant 1', 'Avant 2'], at)) });
    await D.ouvrirSecours(page);
    const [f] = await D.telecharger(page, () => D.lignesSecours(page).first().getByRole('button', { name: 'Télécharger' }).click());
    expect(f.nom).toBe(`trainhub-secours-${at}.json`);
    expect(f.json.instruments[0].categories[0].exercises.map((e: any) => e.title)).toEqual(['Avant 1', 'Avant 2']);
    // le panneau reste ouvert et rien n'a changé
    await expect(D.panneauSecours(page)).toBeVisible();
    expect(await D.titresEnregistres(page)).toEqual(['Actuel']);
  });

  test('« Restaurer » demande confirmation, remplace les données, garde un instantané de l\'état actuel et ferme le panneau @critique', async ({ page, ouvrirAppli }) => {
    const ancien = D.etatDonnees(['Ancien 1', 'Ancien 2'], { trash: [D.entreeExercice('Corbeille d\'avant')] });
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Actuel']), reglages: D.reglageSecours(D.secours(ancien, 'Avant import d\'un fichier JSON', 2, 2)) });
    await D.ouvrirSecours(page);
    await D.lignesSecours(page).first().getByRole('button', { name: 'Restaurer' }).click();
    await expect(D.boite(page)).toContainText('Restaurer cette sauvegarde ?');
    await expect(D.boite(page)).toContainText(/Tes données actuelles seront remplacées par celles du il y a 2 j \(2 exercices\)\./);
    await expect(D.boite(page)).toContainText('Un instantané de tes données actuelles est gardé avant.');
    // Annuler : rien ne bouge
    await D.refuser(page);
    expect(await D.titresEnregistres(page)).toEqual(['Actuel']);
    await expect(D.panneauSecours(page)).toBeVisible();
    await D.lignesSecours(page).first().getByRole('button', { name: 'Restaurer' }).click();
    await D.confirmer(page, 'Restaurer');
    await D.attendreTitres(page, ['Ancien 1', 'Ancien 2']);
    await expect(D.panneauSecours(page)).toHaveCount(0);
    expect((await D.corbeilleEnregistree(page)).map((e: any) => e.data.title), 'la corbeille de l\'instantané revient aussi').toEqual(['Corbeille d\'avant']);
    // l'état d'avant est gardé : 2 instantanés maintenant, le nouveau en dernier
    const s = await D.secoursEnregistres(page);
    expect(s.map((x: any) => x.reason)).toEqual(['Avant import d\'un fichier JSON', 'Avant restauration d\'une sauvegarde de secours']);
    expect(JSON.parse(s[1].json).instruments[0].categories[0].exercises.map((e: any) => e.title)).toEqual(['Actuel']);
    expect(s[1].count).toBe(1);
  });

  test('on peut restaurer l\'instantané de la restauration : aller-retour sans rien perdre', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Actuel']), reglages: D.reglageSecours(avant('x', ['Ancien'], D.MIDI - 3_600_000)) });
    await D.ouvrirSecours(page);
    await D.lignesSecours(page).first().getByRole('button', { name: 'Restaurer' }).click();
    await D.confirmer(page, 'Restaurer');
    await D.attendreTitres(page, ['Ancien']);
    await D.ouvrirSecours(page);
    await expect(D.lignesSecours(page).first().locator('.backups-reason')).toHaveText('Avant restauration d\'une sauvegarde de secours · 1 exercice(s)');
    await D.lignesSecours(page).first().getByRole('button', { name: 'Restaurer' }).click();
    await D.confirmer(page, 'Restaurer');
    await D.attendreTitres(page, ['Actuel']);
  });

  test('un seul exercice dans l\'instantané : la confirmation l\'écrit au singulier', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Actuel']), reglages: D.reglageSecours(avant('x', ['Seul'], D.MIDI - 1000)) });
    await D.ouvrirSecours(page);
    await D.lignesSecours(page).first().getByRole('button', { name: 'Restaurer' }).click();
    await expect(D.boite(page)).toContainText('(1 exercice).');
  });

  test('la restauration est enregistrée tout de suite : elle survit à un rechargement', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Actuel']), reglages: D.reglageSecours(avant('x', ['Ancien'], D.MIDI - 5000)) });
    await D.ouvrirSecours(page);
    await D.lignesSecours(page).first().getByRole('button', { name: 'Restaurer' }).click();
    await D.confirmer(page, 'Restaurer');
    await D.attendreTitres(page, ['Ancien']);
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    expect(await D.titresEnregistres(page)).toEqual(['Ancien']);
  });

  // DO-05 : `resetHistory()` puis `save()` (qui ajoute un instantané) : l'historique compte deux étapes identiques, « Annuler » reste actif et ne change rien (l'import, lui, n'en ajoute pas).
  test('après une restauration l\'historique repart de zéro : « Annuler » est grisé, comme après un import', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Actuel']), reglages: D.reglageSecours(avant('x', ['Ancien'], D.MIDI - 5000)) });
    await D.ouvrirSecours(page);
    await D.lignesSecours(page).first().getByRole('button', { name: 'Restaurer' }).click();
    await D.confirmer(page, 'Restaurer');
    await D.attendreTitres(page, ['Ancien']);
    expect(await D.historique(page)).toEqual({ annuler: false, retablir: false });
  });

  test('on ne garde que les 12 derniers instantanés : un 13ᵉ fait partir le plus ancien', async ({ page, ouvrirAppli }) => {
    const douze = Array.from({ length: 12 }, (_, i) => avant(`s${i}`, [`Version ${i + 1}`], t('2026-11-01T10:00:00+01:00') + i * 60_000));
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Actuel']), reglages: D.reglageSecours(...douze) });
    await D.importerEtConfirmer(page, D.fichierJson('s.json', D.etatDonnees(['Importé'])));
    await D.attendreTitres(page, ['Importé']);
    const s = await D.secoursEnregistres(page);
    expect(s).toHaveLength(12);
    expect(JSON.parse(s[0].json).instruments[0].categories[0].exercises[0].title, 'le plus ancien est parti').toBe('Version 2');
    expect(JSON.parse(s[11].json).instruments[0].categories[0].exercises[0].title, 'le nouveau est en dernier').toBe('Actuel');
    await D.fermerPanneau(page);
    await D.ouvrirSecours(page);
    await expect(D.lignesSecours(page)).toHaveCount(12);
    await expect(D.lignesSecours(page).first().locator('.backups-reason')).toHaveText('Avant import d\'un fichier JSON · 1 exercice(s)');
  });

  test('Échap referme le panneau sans rien changer', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Actuel']), reglages: D.reglageSecours(avant('x', ['Ancien'], D.MIDI - 5000)) });
    await D.ouvrirSecours(page);
    await page.keyboard.press('Escape');
    await expect(D.panneauSecours(page)).toHaveCount(0);
    expect(await D.titresEnregistres(page)).toEqual(['Actuel']);
  });

  test('un clic à côté du panneau le referme sans rien changer @ordinateur', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Actuel']), reglages: D.reglageSecours(avant('x', ['Ancien'], D.MIDI - 5000)) });
    await D.ouvrirSecours(page);
    await page.locator('.ctx-backdrop').click({ position: { x: 3, y: 3 } });
    await expect(D.panneauSecours(page)).toHaveCount(0);
    expect(await D.titresEnregistres(page)).toEqual(['Actuel']);
  });

  test('si la mémoire est pleine, l\'import va jusqu\'au bout même sans pouvoir garder d\'instantané', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Actuel']) });
    await page.evaluate(() => {
      const o = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k: string, v: string) { if (k === 'trainhub.backups.v1') throw new DOMException('quota', 'QuotaExceededError'); return o.call(this, k, v); };
    });
    await D.importerEtConfirmer(page, D.fichierJson('s.json', D.etatDonnees(['Importé'])));
    await D.attendreTitres(page, ['Importé']);
    expect(await D.secoursEnregistres(page)).toEqual([]);
  });

  test('le panneau tient dans l\'écran du téléphone, « Fermer » reste atteignable @mobile', async ({ page, ouvrirAppli }) => {
    const liste = Array.from({ length: 12 }, (_, i) => avant(`s${i}`, [`Version ${i + 1}`], D.MIDI - (i + 1) * 3_600_000));
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Actuel']), reglages: D.reglageSecours(...liste) });
    await D.ouvrirSecours(page);
    const b = (await D.panneauSecours(page).boundingBox())!, v = page.viewportSize()!;
    expect(b.x).toBeGreaterThanOrEqual(-1); expect(b.x + b.width).toBeLessThanOrEqual(v.width + 1);
    expect(b.y).toBeGreaterThanOrEqual(-1); expect(b.y + b.height).toBeLessThanOrEqual(v.height + 1);
    await D.panneauSecours(page).getByRole('button', { name: 'Fermer' }).scrollIntoViewIfNeeded();
    await expect(D.panneauSecours(page).getByRole('button', { name: 'Fermer' })).toBeInViewport();
    await D.lignesSecours(page).last().getByRole('button', { name: 'Restaurer' }).scrollIntoViewIfNeeded();
    await expect(D.lignesSecours(page).last().getByRole('button', { name: 'Restaurer' })).toBeInViewport();
  });

  test('mémoire du navigateur pleine : la nouvelle sauvegarde de secours est gardée, les plus anciennes lui laissent la place (v310) @critique', async ({ page, ouvrirAppli }) => {
    const vieilles = [1, 2, 3].map((n) => ({ at: n, reason: `Vieille ${n}`, count: 1, json: 'x'.repeat(4000) }));
    await page.addInitScript(([liste]) => {
      if (!localStorage.getItem('trainhub.backups.v1')) localStorage.setItem('trainhub.backups.v1', liste);
      const ecrire = Storage.prototype.setItem;   // le navigateur refuse au-delà d'une certaine taille
      Storage.prototype.setItem = function (k: string, v: string) { if (k === 'trainhub.backups.v1' && v.length > 13_000) throw new DOMException('plein', 'QuotaExceededError'); return ecrire.call(this, k, v); };
    }, [JSON.stringify(vieilles)]);
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Local']) });
    await D.importerEtConfirmer(page, D.fichierJson('autre.json', JSON.stringify(D.etatDonnees(['Importé']))));
    await expect.poll(() => D.titresEnregistres(page)).toEqual(['Importé']);
    const gardees = await page.evaluate(() => JSON.parse(localStorage.getItem('trainhub.backups.v1')!).map((b: any) => b.reason));
    expect(gardees.at(-1)).toBe('Avant import d\'un fichier JSON');
    expect(gardees).not.toContain('Vieille 1');
    expect(gardees).toContain('Vieille 3');
  });
});
