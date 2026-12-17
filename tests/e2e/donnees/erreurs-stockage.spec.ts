// MODULE « donnees » — STOCKAGE DES FICHIERS : QUAND LE NAVIGATEUR REFUSE. Observé en boîte noire (16/12/2026) : le contenu d'un fichier ou d'une capture est rangé dans IndexedDB ; si le navigateur
// refuse (disque plein → QuotaExceededError, navigation privée, IndexedDB absent), l'appli le dit (« Fichier non enregistré » / « Image non enregistrée » : « Stockage plein, ou navigation privée activée
// sur cet appareil. ») et ne laisse RIEN dans la fiche (pas de pièce jointe fantôme). Le refus est simulé dans la page ; sous WebKit-Linux, c'est ce même message que donne naturellement l'ENV-FI-01.
import { test, expect } from '../support/fixtures';
import * as D from './aide-donnees';

test.beforeEach(async ({ page }) => { await D.figerHorloge(page); });   // jamais l'heure réelle : voir `MIDI`

const MSG = 'Stockage plein, ou navigation privée activée sur cet appareil.';
type Refus = 'plein' | 'ouverture';
async function simulerRefus(page: any, mode: Refus) {
  await page.addInitScript((m: string) => {
    if (m === 'plein') IDBObjectStore.prototype.put = function () { throw new DOMException('Le disque est plein', 'QuotaExceededError'); };
    else indexedDB.open = function () { const r: any = { error: new DOMException('IndexedDB indisponible (navigation privée)', 'InvalidStateError') }; setTimeout(() => r.onerror && r.onerror(new Event('error')), 0); return r; } as any;
  }, mode);
}

for (const mode of ['plein', 'ouverture'] as Refus[]) {
  const cause = mode === 'plein' ? 'le disque est plein (QuotaExceededError)' : 'IndexedDB est indisponible (navigation privée)';
  test.describe(`Données : ${cause} @donnees`, () => {
    test('ajouter un fichier joint : « Fichier non enregistré », et aucune pièce jointe n\'est créée @critique', async ({ page, ouvrirAppli }) => {
      await simulerRefus(page, mode);
      await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']) });
      await D.ouvrirTechnique(page);
      await D.ajouterFichiers(page, D.fiche(page, 'Gamme'), D.mp3());
      await expect(D.boite(page)).toContainText('Fichier non enregistré');
      await expect(D.boite(page)).toContainText(MSG);
      await D.confirmer(page, 'OK');
      expect((await D.exo(page, 'Gamme')).files).toEqual([]);
      await expect(D.fiche(page, 'Gamme').locator('input:focus')).toHaveCount(0);
    });

    test('ajouter une capture : « Image non enregistrée », et aucune image fantôme', async ({ page, ouvrirAppli }) => {
      await simulerRefus(page, mode);
      await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']) });
      await D.ouvrirTechnique(page);
      await D.ajouterFichiers(page, D.fiche(page, 'Gamme'), D.png());
      await expect(D.boite(page)).toContainText('Image non enregistrée');
      await expect(D.boite(page)).toContainText(MSG);
      await D.confirmer(page, 'OK');
      expect((await D.exo(page, 'Gamme')).images).toEqual([]);
    });

    test('le reste de l\'appli continue de marcher après le refus (les données de la fiche ne sont pas touchées)', async ({ page, ouvrirAppli }) => {
      await simulerRefus(page, mode);
      await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']) });
      await D.ouvrirTechnique(page);
      await D.ajouterFichiers(page, D.fiche(page, 'Gamme'), D.mp3());
      await D.confirmer(page, 'OK');
      const champ = D.fiche(page, 'Gamme').locator('input.exercise-title').first();
      await champ.fill('Gamme renommée'); await champ.press('Enter');
      await expect.poll(async () => (await D.titresEnregistres(page)).join()).toBe('Gamme renommée');
    });
  });
}

test.describe('Données : demande de stockage durable @donnees', () => {
  test('à chaque fichier rangé, l\'appli demande au navigateur de ne pas effacer ses données (`navigator.storage.persist`)', async ({ page, ouvrirAppli, browserName }) => {
    D.sansBlobIndexedDB(test, browserName);
    await page.addInitScript(() => { (window as any).__persist = 0; try { Object.defineProperty(navigator, 'storage', { configurable: true, value: { persist: () => { (window as any).__persist++; return Promise.resolve(true); }, estimate: () => Promise.resolve({ usage: 1234 }) } }); } catch { /* */ } });
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatDonnees(['Gamme']) });
    await D.ouvrirTechnique(page);
    await D.ajouterFichier(page, D.fiche(page, 'Gamme'), D.mp3('boucle.mp3'));
    await expect.poll(() => page.evaluate(() => (window as any).__persist)).toBeGreaterThan(0);
  });
});
