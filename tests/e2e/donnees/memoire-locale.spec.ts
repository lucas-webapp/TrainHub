// MODULE « donnees » — MÉMOIRE LOCALE ET SAUVEGARDE AUTOMATIQUE. Observé en boîte noire (16/12/2026) : tout est gardé dans le navigateur (`localStorage["trainhub.v1"]` pour l'état, un lot par mois pour le
// journal `trainhub.log.AAAA-MM`, IndexedDB pour le contenu des fichiers et images) ; chaque modification est enregistrée aussitôt, les gestes continus (saisie d'une note, molette) toutes les 300 ms au plus
// et à la fermeture / au passage en arrière-plan de la page ; l'historique Annuler / Rétablir, lui, ne survit pas à un rechargement. Une mémoire illisible ou absente ramène à l'état d'origine
// (Basse, Guitare, Piano) sans planter. Aucune connexion : le mode « sans compte ».
import { test, expect } from '../support/fixtures';
import * as D from './aide-donnees';

test.beforeEach(async ({ page }) => { await D.figerHorloge(page); });   // jamais l'heure réelle : voir `MIDI`

const titreEnregistre = async (page: any) => (await D.titresEnregistres(page)).join('|');

test.describe('Données : sauvegarde automatique @donnees', () => {
  test('un renommage est enregistré tout de suite, et l\'état porte une date de dernière modification @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']) });
    const avant = (await D.lireEtat(page)).updatedAt;
    await D.ouvrirTechnique(page);
    const champ = D.fiche(page, 'Gamme').locator('input.exercise-title').first();
    await champ.fill('Gamme majeure');
    await champ.press('Enter');
    await expect.poll(() => titreEnregistre(page)).toBe('Gamme majeure');
    expect((await D.lireEtat(page)).updatedAt).toBeGreaterThanOrEqual(avant);
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    expect(await titreEnregistre(page)).toBe('Gamme majeure');
    await D.ouvrirTechnique(page);
    await expect(D.fiche(page, 'Gamme').locator('input.exercise-title').first()).toHaveValue('Gamme majeure');
  });

  test('un ajout, un déplacement en corbeille puis une restauration sont tous enregistrés, sans rechargement ni bouton « Enregistrer »', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Alpha', 'Bravo']) });
    await D.ouvrirTechnique(page);
    const saisie = page.locator('#folder-container .add-exercise-row input');
    await saisie.fill('Charlie'); await saisie.press('Enter');
    await expect.poll(() => titreEnregistre(page)).toBe('Alpha|Bravo|Charlie');
    await D.actionExercice(page, D.fiche(page, 'Bravo'), 'Supprimer…');
    await D.confirmerSuppression(page);
    await expect.poll(() => titreEnregistre(page)).toBe('Alpha|Charlie');
    expect((await D.corbeilleEnregistree(page)).map((t: any) => t.data.title)).toEqual(['Bravo']);
  });

  test('une note tapée est enregistrée sans attendre : au plus 300 ms, et à la fermeture de la page même si le délai n\'est pas écoulé @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']) });
    await D.ouvrirTechnique(page);
    const note = D.fiche(page, 'Gamme').getByPlaceholder('Remarques, points à retravailler…');
    await D.fiche(page, 'Gamme').getByRole('button', { name: /Note mobile/ }).click();
    await note.click();
    // Deux frappes dans le même instant puis « la page se ferme » : tout est lu SYNCHRONEMENT dans la même tâche, sans laisser la minuterie de 300 ms se déclencher.
    const lu = await note.evaluate((el: HTMLTextAreaElement) => {
      el.value = 'premier'; el.dispatchEvent(new Event('input', { bubbles: true }));
      el.value = 'premier second'; el.dispatchEvent(new Event('input', { bubbles: true }));
      window.dispatchEvent(new Event('pagehide'));
      const e = JSON.parse(localStorage.getItem('trainhub.v1')!);
      return e.instruments[0].categories[0].exercises[0].notes;
    });
    expect(lu).toBe('premier second');
  });

  test('passer la page en arrière-plan (onglet caché, application réduite) enregistre aussi la saisie en cours', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']) });
    await D.ouvrirTechnique(page);
    await D.fiche(page, 'Gamme').getByRole('button', { name: /Note mobile/ }).click();
    const note = D.fiche(page, 'Gamme').getByPlaceholder('Remarques, points à retravailler…');
    await note.click();
    const lu = await note.evaluate((el: HTMLTextAreaElement) => {
      el.value = 'a'; el.dispatchEvent(new Event('input', { bubbles: true }));
      el.value = 'ab'; el.dispatchEvent(new Event('input', { bubbles: true }));
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
      return JSON.parse(localStorage.getItem('trainhub.v1')!).instruments[0].categories[0].exercises[0].notes;
    });
    expect(lu).toBe('ab');
  });

  test('l\'historique Annuler / Rétablir est propre à la session : après un rechargement il repart de zéro, les données restent', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']) });
    await D.ouvrirTechnique(page);
    const champ = D.fiche(page, 'Gamme').locator('input.exercise-title').first();
    await champ.fill('Modifié'); await champ.press('Enter');
    await expect.poll(() => titreEnregistre(page)).toBe('Modifié');
    expect((await D.historique(page)).annuler).toBe(true);
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    expect(await D.historique(page)).toEqual({ annuler: false, retablir: false });
    expect(await titreEnregistre(page)).toBe('Modifié');
  });

  test('une séance du journal est rangée dans le lot de SON mois, sans toucher aux autres lots', async ({ page, ouvrirAppli }) => {
    const reglages = D.moisJournal('2026-10', [D.seance('r-oct', new Date('2026-10-12T18:00:00+02:00').getTime())], [], 7);
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']), reglages });
    expect(Object.keys(await D.journalEnregistre(page))).toEqual(['2026-10']);
    expect((await D.journalEnregistre(page))['2026-10'].updatedAt).toBe(7);
  });
});

test.describe('Données : mémoire absente, illisible ou refusée @donnees', () => {
  const PAR_DEFAUT = ['Basse', 'Guitare', 'Piano'];
  const espaces = (page: any) => page.locator('#instrument-select option').allInnerTexts();

  test('première ouverture, mémoire vide : trois espaces d\'origine (Basse, Guitare, Piano), rien d\'enregistré tant qu\'on ne touche à rien @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais' });
    expect(await espaces(page)).toEqual(PAR_DEFAUT);
    expect(await D.lireEtat(page)).toBeNull();
  });

  for (const [nom, contenu] of [['du texte qui n\'est pas du JSON', 'pas du json {'], ['du JSON sans liste d\'espaces', JSON.stringify({ instruments: 'x' })], ['une valeur `null`', 'null']] as const) {
    test(`une mémoire principale illisible (${nom}) ramène aux espaces d'origine sans planter ; la première modification repart sur une mémoire saine`, async ({ page, ouvrirAppli }) => {
      await ouvrirAppli({ accueil: 'jamais', reglages: { 'trainhub.v1': contenu } });
      expect(await espaces(page)).toEqual(PAR_DEFAUT);
      await D.ouvrirTechnique(page);
      const saisie = page.locator('#folder-container .add-exercise-row input');
      await saisie.fill('Premier exercice'); await saisie.press('Enter');
      await expect.poll(async () => (await D.lireEtat(page))?.instruments?.map((i: any) => i.name)).toEqual(PAR_DEFAUT);
      expect(await D.titresEnregistres(page)).toEqual(['Premier exercice']);
    });
  }

  test('les autres clés de l\'appli (réglages d\'appareil) abîmées ne l\'empêchent pas de démarrer', async ({ page, ouvrirAppli }) => {
    const abimees = Object.fromEntries(['trainhub.audioList.v1', 'trainhub.pickOpen.v1', 'trainhub.artistIgnore.v1', 'trainhub.diceBag.v1', 'trainhub.logPending.v1', 'trainhub.logDirty.v1', 'trainhub.audioLog.v1', 'trainhub.trashRemind.v1', 'trainhub.tabOrder.v1'].map((k) => [k, '{pas du json']));
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']), reglages: abimees });
    await D.ouvrirTechnique(page);
    await expect(D.fiche(page, 'Gamme')).toBeVisible();
    expect(await titreEnregistre(page)).toBe('Gamme');
  });

  test('si la mémoire du navigateur est totalement refusée (réglage « bloquer tous les cookies et données »), l\'appli s\'ouvre quand même sur les espaces d\'origine', async ({ page, garde }) => {
    await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('denied', 'SecurityError'); } }); });
    await page.goto('/index.html');
    await expect(page.locator('#folder-container')).toBeAttached();
    await expect(page.locator('#instrument-select option')).toHaveText(PAR_DEFAUT);
    expect(garde.bloquees).toEqual([]);
  });

  // DO-07 : `saveLocal()` n'écrit qu'un `console.error` quand le navigateur refuse (stockage plein, navigation privée) ; l'écran ne dit rien, l'utilisateur continue de travailler sur des données qui ne sont plus gardées.
  test('quand le navigateur refuse d\'enregistrer (stockage plein), l\'appli le dit @critique', async ({ page, ouvrirAppli }) => {
    test.fail(true, 'DO-07 : si localStorage est plein, `saveLocal` écrit seulement dans la console : aucun message, les modifications suivantes sont perdues au rechargement sans que l\'utilisateur le sache');
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']) });
    await D.ouvrirTechnique(page);
    await page.evaluate(() => {
      const o = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k: string, v: string) { if (k === 'trainhub.v1') throw new DOMException('quota', 'QuotaExceededError'); return o.call(this, k, v); };
    });
    const champ = D.fiche(page, 'Gamme').locator('input.exercise-title').first();
    await champ.fill('Perdu'); await champ.press('Enter');
    await expect(page.locator('.toast, .app-dialog').filter({ hasText: /plein|enregistr|espace|stockage/i })).toBeVisible();
  });

  test('quand l\'écriture échoue, ce qui est à l\'écran reste utilisable (aucune page blanche, aucune erreur de page)', async ({ page, ouvrirAppli }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']) });
    await D.ouvrirTechnique(page);
    await page.evaluate(() => {
      const o = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k: string, v: string) { if (k === 'trainhub.v1') throw new DOMException('quota', 'QuotaExceededError'); return o.call(this, k, v); };
    });
    const champ = D.fiche(page, 'Gamme').locator('input.exercise-title').first();
    await champ.fill('Toujours là'); await champ.press('Enter');
    await expect(champ).toHaveValue('Toujours là');
    const saisie = page.locator('#folder-container .add-exercise-row input');
    await saisie.fill('Deuxième'); await saisie.press('Enter');
    await expect(page.locator('#folder-container .exercise-title').nth(1)).toHaveValue('Deuxième');
    expect(erreurs).toEqual([]);
  });
});
