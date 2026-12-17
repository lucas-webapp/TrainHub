// MODULE « donnees » — RÉIMPORT DES IMAGES (Paramètres › Données › Images › « Réimporter des images… »). Observé en boîte noire (16/12/2026) : les images exportées s'appellent « Espace - Titre - n.ext » ;
// chacune retrouve son exercice par l'espace et le titre (sans tenir compte des majuscules ni des caractères interdits) ; une image déjà là (même taille) est ignorée, ou simplement remise sur l'appareil
// si son contenu manquait ; les autres sont ajoutées ; celles dont l'exercice est introuvable ou ambigu sont présentées une à une dans « Images à rattacher » (choisir l'exercice, ou « Ne pas importer »).
// Le contenu d'une image vit dans IndexedDB : sous WebKit-Linux (Playwright) un Blob n'y entre pas (ENV-FI-01) ; les tests qui doivent RANGER une image sont donc ignorés là, pas ceux de la boîte « à rattacher ».
import { test, expect } from '../support/fixtures';
import * as D from './aide-donnees';

test.beforeEach(async ({ page }) => { await D.figerHorloge(page); });   // jamais l'heure réelle : voir `MIDI`

const ROUGE = D.png('Basse - Gamme - 1.png', [192, 57, 43], 40, 20);
const BLEU = D.png('Basse - Gamme - 2.png', [30, 90, 200], 30, 30);
const meta = (id: string, nom: string, taille: number, extra: Record<string, unknown> = {}) => D.meta(id, nom, 'image/png', taille, extra);
const etat = (images: Array<ReturnType<typeof meta>> = [], autres: string[] = ['Arpèges']) => D.etatAvecImages([{ titre: 'Gamme', images }, ...autres.map((titre) => ({ titre, images: [] as any[] }))]);
const imagesDe = async (page: any, titre: string) => (await D.exo(page, titre)).images as Array<{ id: string; name: string; type: string; size: number }>;

test.describe('Données : réimporter des images @donnees', () => {
  test('une image dont le contenu manquait est remise sur l\'appareil, sans doublon dans la fiche @critique', async ({ page, ouvrirAppli, browserName }) => {
    D.sansBlobIndexedDB(test, browserName);
    await ouvrirAppli({ accueil: 'jamais', etat: etat([meta('img-a', 'a.png', ROUGE.buffer.length)]) });
    expect(await D.octetsRanges(page, 'img-a')).toBe(false);
    await D.choisirImagesAReimporter(page, ROUGE);
    await expect(D.message(page, 'Images réimportées : 0 ajoutée, 1 restaurée, 0 déjà présente.')).toBeVisible();
    expect(await D.octetsRanges(page, 'img-a'), 'le contenu est revenu sous l\'identifiant de la fiche').toBe(true);
    expect((await imagesDe(page, 'Gamme')).map((i) => i.id)).toEqual(['img-a']);
  });

  test('une image qui n\'était pas dans la fiche est ajoutée à son exercice (nom, type, taille) @critique', async ({ page, ouvrirAppli, browserName }) => {
    D.sansBlobIndexedDB(test, browserName);
    await ouvrirAppli({ accueil: 'jamais', etat: etat() });
    await D.choisirImagesAReimporter(page, ROUGE);
    await expect(D.message(page, 'Images réimportées : 1 ajoutée, 0 restaurée, 0 déjà présente.')).toBeVisible();
    const [i] = await imagesDe(page, 'Gamme');
    expect(i).toMatchObject({ name: 'Basse - Gamme - 1.png', type: 'image/png', size: ROUGE.buffer.length });
    expect(await D.octetsRanges(page, i.id)).toBe(true);
    // l'onglet « Images » de la fiche la montre
    await D.fermerPanneau(page);
    await D.ouvrirTechnique(page);
    await expect(D.fiche(page, 'Gamme').locator('.img-fig')).toHaveCount(1);
  });

  test('une image déjà présente (même taille, contenu là) est ignorée : rien n\'est dupliqué', async ({ page, ouvrirAppli, browserName }) => {
    D.sansBlobIndexedDB(test, browserName);
    await ouvrirAppli({ accueil: 'jamais', etat: etat([meta('img-a', 'a.png', ROUGE.buffer.length)]) });
    await D.rangerOctets(page, 'img-a', ROUGE.buffer, 'image/png');
    await D.choisirImagesAReimporter(page, ROUGE);
    await expect(D.message(page, 'Images réimportées : 0 ajoutée, 0 restaurée, 1 déjà présente.')).toBeVisible();
    expect((await imagesDe(page, 'Gamme')).map((i) => i.id)).toEqual(['img-a']);
  });

  test('plusieurs images d\'un coup : le message additionne ajoutées, restaurées et déjà présentes au pluriel @critique', async ({ page, ouvrirAppli, browserName }) => {
    D.sansBlobIndexedDB(test, browserName);
    const vert = D.png('Basse - Gamme - 3.png', [39, 174, 96], 20, 20), jaune = D.png('Basse - Arpèges - 1.png', [240, 200, 20], 20, 25), violet = D.png('Basse - Arpèges - 2.png', [150, 40, 160], 25, 25);
    const e: any = etat([meta('img-a', 'a.png', ROUGE.buffer.length), meta('img-b', 'b.png', BLEU.buffer.length)]);
    await ouvrirAppli({ accueil: 'jamais', etat: e });
    await D.rangerOctets(page, 'img-b', BLEU.buffer, 'image/png');   // b : présente ; a : à restaurer
    await D.choisirImagesAReimporter(page, ROUGE, BLEU, vert, jaune, violet);
    await expect(D.message(page, 'Images réimportées : 3 ajoutées, 1 restaurée, 1 déjà présente.')).toBeVisible();
    expect((await imagesDe(page, 'Gamme')).map((i) => i.size)).toEqual([ROUGE.buffer.length, BLEU.buffer.length, vert.buffer.length]);
    expect((await imagesDe(page, 'Arpèges')).map((i) => i.name)).toEqual(['Basse - Arpèges - 1.png', 'Basse - Arpèges - 2.png']);
  });

  test('l\'espace et le titre se comparent sans tenir compte des majuscules ; les caractères interdits du titre sont remplacés comme à l\'export', async ({ page, ouvrirAppli, browserName }) => {
    D.sansBlobIndexedDB(test, browserName);
    await ouvrirAppli({ accueil: 'jamais', etat: D.etatAvecImages([{ titre: 'AC/DC : Back?' }, { titre: 'Autre' }]) });
    await D.choisirImagesAReimporter(page, D.png('BASSE - ac_dc _ back_ - 1.png', [1, 2, 3], 10, 10));
    await expect(D.message(page, /^Images réimportées : 1 ajoutée/)).toBeVisible();
    expect(await imagesDe(page, 'AC/DC : Back?')).toHaveLength(1);
  });

  test('la boucle complète : exporter les images d\'un exercice, les perdre de l\'appareil, les réimporter depuis l\'archive @critique', async ({ page, ouvrirAppli, browserName }) => {
    D.sansBlobIndexedDB(test, browserName);
    await D.fauxSelecteurDeDossier(page, 'absent');
    await ouvrirAppli({ accueil: 'jamais', etat: etat([meta('img-a', 'a.png', ROUGE.buffer.length), meta('img-b', 'b.png', BLEU.buffer.length)]) });
    await D.rangerOctets(page, 'img-a', ROUGE.buffer, 'image/png');
    await D.rangerOctets(page, 'img-b', BLEU.buffer, 'image/png');
    await D.ouvrirDonnees(page);
    const fichiers = await D.telecharger(page, async () => { await D.ligneReglage(page, 'Exporter').click(); await D.confirmer(page, 'Avec les images'); }, 2);
    const entrees = D.lireZip(fichiers.find((f) => f.nom.endsWith('.zip'))!.octets);
    expect(entrees.map((e) => e.nom)).toEqual(['images/Basse - Gamme - 1.png', 'images/Basse - Gamme - 2.png']);
    // « perdre » les images de l'appareil : appareil neuf (fiche gardée, contenu parti)
    await page.evaluate(() => new Promise<void>((ok) => { const r = indexedDB.open('trainhub-files', 1); r.onsuccess = () => { const tx = r.result.transaction('files', 'readwrite'); tx.objectStore('files').clear(); tx.oncomplete = () => { r.result.close(); ok(); }; }; }));
    expect(await D.idsRanges(page)).toEqual([]);
    await D.choisirImagesAReimporter(page, ...entrees.map((e) => ({ name: e.nom.replace('images/', ''), mimeType: 'image/png', buffer: e.octets })));
    await expect(D.message(page, 'Images réimportées : 0 ajoutée, 2 restaurées, 0 déjà présente.')).toBeVisible();
    expect(await D.idsRanges(page)).toEqual(['img-a', 'img-b']);
    expect((await imagesDe(page, 'Gamme')).map((i) => i.id)).toEqual(['img-a', 'img-b']);
  });

  test('une sélection sans aucune image est refusée ; les autres fichiers d\'une sélection mixte sont ignorés', async ({ page, ouvrirAppli, browserName }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: etat() });
    await D.choisirImagesAReimporter(page, { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('bonjour') });
    await expect(D.boite(page)).toContainText('Aucune image');
    await expect(D.boite(page)).toContainText('La sélection ne contient aucune image.');
    await D.confirmer(page, 'OK');
    expect(await imagesDe(page, 'Gamme')).toEqual([]);
    D.sansBlobIndexedDB(test, browserName);
    await D.choisirImagesAReimporter(page, { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('bonjour') }, ROUGE);
    await expect(D.message(page, 'Images réimportées : 1 ajoutée, 0 restaurée, 0 déjà présente.')).toBeVisible();
  });
});

test.describe('Données : images à rattacher à la main @donnees', () => {
  const inconnue = (nom = 'photo.png') => D.png(nom, [10, 20, 30], 12, 12);

  test('une image au nom inconnu ouvre « Images à rattacher » avec tous les exercices à choisir ; rien n\'est présélectionné @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: etat() });
    await D.choisirImagesAReimporter(page, inconnue());
    await expect(D.boiteImages(page)).toBeVisible();
    await expect(D.boiteImages(page)).toContainText('Images à rattacher');
    await expect(D.boiteImages(page)).toContainText('1 à rattacher à la main : choisis l\'exercice de chacune, ou laisse « Ne pas importer ».');
    await expect(D.boiteImages(page).locator('.reimport-name')).toHaveText('photo.png');
    const choix = D.boiteImages(page).locator('select');
    await expect(choix).toHaveValue('');
    await expect(choix.locator('option')).toHaveText(['Ne pas importer', 'Basse › Technique › Gamme', 'Basse › Technique › Arpèges']);
    await expect(D.boiteImages(page).getByRole('button')).toHaveText(['Annuler', 'Importer']);
  });

  test('« Annuler » (ou Échap) n\'importe rien, même les images déjà rattachées automatiquement n\'ont pas d\'effet tardif', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: etat() });
    await D.choisirImagesAReimporter(page, inconnue());
    await D.boiteImages(page).getByRole('button', { name: 'Annuler' }).click();
    await expect(D.boiteImages(page)).toHaveCount(0);
    await D.choisirImagesAReimporter(page, inconnue());
    await expect(D.boiteImages(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(D.boiteImages(page)).toHaveCount(0);
    expect(await imagesDe(page, 'Gamme')).toEqual([]);
    await expect(page.locator('.settings-panel'), 'Échap ne ferme que la boîte d\'image, pas les Paramètres déjà refermés').toHaveCount(0);
  });

  test('on choisit l\'exercice de l\'image puis « Importer » : elle est rangée dedans @critique', async ({ page, ouvrirAppli, browserName }) => {
    D.sansBlobIndexedDB(test, browserName);
    await ouvrirAppli({ accueil: 'jamais', etat: etat() });
    await D.choisirImagesAReimporter(page, inconnue('capture-ecran.png'));
    await D.boiteImages(page).locator('select').selectOption({ label: 'Basse › Technique › Arpèges' });
    await D.boiteImages(page).getByRole('button', { name: 'Importer' }).click();
    await expect(D.boiteImages(page)).toHaveCount(0);
    await expect(D.message(page, 'Images réimportées : 1 ajoutée, 0 restaurée, 0 déjà présente.')).toBeVisible();
    expect((await imagesDe(page, 'Arpèges')).map((i) => i.name)).toEqual(['capture-ecran.png']);
    expect(await imagesDe(page, 'Gamme')).toEqual([]);
  });

  test('« Ne pas importer » laisse l\'image de côté ; les images retrouvées toutes seules sont tout de même importées', async ({ page, ouvrirAppli, browserName }) => {
    D.sansBlobIndexedDB(test, browserName);
    await ouvrirAppli({ accueil: 'jamais', etat: etat() });
    await D.choisirImagesAReimporter(page, ROUGE, inconnue('inconnue-1.png'), inconnue('inconnue-2.png'));
    await expect(D.boiteImages(page)).toContainText('1 image rattachée automatiquement. 2 à rattacher à la main');
    await expect(D.boiteImages(page).locator('.reimport-row')).toHaveCount(2);
    await D.boiteImages(page).locator('select').nth(1).selectOption({ label: 'Basse › Technique › Arpèges' });
    await D.boiteImages(page).getByRole('button', { name: 'Importer' }).click();
    await expect(D.message(page, 'Images réimportées : 2 ajoutées, 0 restaurée, 0 déjà présente.')).toBeVisible();
    expect((await imagesDe(page, 'Gamme')).map((i) => i.name)).toEqual(['Basse - Gamme - 1.png']);
    expect((await imagesDe(page, 'Arpèges')).map((i) => i.name)).toEqual(['inconnue-2.png']);
  });

  test('un exercice homonyme dans deux chapitres est ambigu : les deux sont proposés en tête (★), choisis par l\'utilisateur', async ({ page, ouvrirAppli }) => {
    const e: any = etat([], []);
    e.instruments[0].categories.push({ id: 'ch-1', name: 'Autre', color: '#fff', folders: [], exercises: [{ ...e.instruments[0].categories[0].exercises[0], id: 'jumeau', images: [] }] });
    await ouvrirAppli({ accueil: 'jamais', etat: e });
    await D.choisirImagesAReimporter(page, ROUGE);
    await expect(D.boiteImages(page)).toBeVisible();
    await expect(D.boiteImages(page).locator('select option')).toHaveText(['Ne pas importer', '★ Basse › Technique › Gamme', '★ Basse › Autre › Gamme']);
    await expect(D.boiteImages(page).locator('select')).toHaveValue('');   // deux pistes : pas de présélection
  });

  test('un exercice renommé : l\'image est proposée avec les exercices de même titre d\'un autre espace en tête', async ({ page, ouvrirAppli }) => {
    const e: any = D.etatAvecImages([{ titre: 'Gamme' }]);
    e.instruments.push({ id: 'esp-1', name: 'Piano', categories: [{ id: 'ch-p', name: 'Gammes', color: '#fff', folders: [], exercises: [{ id: 'g-piano', title: 'Gamme', notes: '', images: [] }, { id: 'autre-piano', title: 'Trille', notes: '', images: [] }] }] });
    await ouvrirAppli({ accueil: 'jamais', etat: e });
    await D.choisirImagesAReimporter(page, D.png('Guitare - Gamme - 1.png', [5, 5, 5], 10, 10));   // l'espace « Guitare » n'existe plus
    await expect(D.boiteImages(page).locator('select option')).toHaveText(['Ne pas importer', '★ Basse › Technique › Gamme', '★ Piano › Gammes › Gamme', 'Piano › Gammes › Trille']);
  });

  test('si le navigateur refuse de ranger l\'image (stockage plein), l\'appli le dit et ne touche pas à la fiche', async ({ page, ouvrirAppli }) => {
    await page.addInitScript(() => { IDBObjectStore.prototype.put = function () { throw new DOMException('plein', 'QuotaExceededError'); }; });
    await ouvrirAppli({ accueil: 'jamais', etat: etat() });
    await D.choisirImagesAReimporter(page, ROUGE);
    await expect(D.boite(page)).toContainText('Images non enregistrées');
    await expect(D.boite(page)).toContainText('Certaines images n\'ont pas pu être enregistrées : stockage plein, ou navigation privée activée.');
    await D.confirmer(page, 'OK');
    expect(await imagesDe(page, 'Gamme')).toEqual([]);
  });
});
