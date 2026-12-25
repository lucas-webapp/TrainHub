// MODULE « audio » — « MODIFIER LE SON » : couper une intro, ne garder qu'une partie (fenêtre flottante `.audio-edit-panel`). Observé en boîte noire (13/12/2026) : ouverte par le bouton « Modifier le son » du lecteur (fichier joint
// seulement), le crayon-ciseau de la puce du fichier ou son menu « Modifier le son… » ; l'en-tête dit « nom · 0:08.0 · stéréo » ; la sélection se pose par les champs « Début » / « Fin » (m:ss.mmm) ou à la souris ; « Garder » /
// « Couper » ; ↶ annule la dernière coupe ; « Enregistrer » (désactivé tant que rien n'est modifié) range un MP3 neuf : « Nouveau fichier » (l'original reste), « Remplacer fichier » (confirmation, l'original disparaît) ou « Autre exercice… ».
// Les tests écoutent l'ÉTAT (durées, fichiers de la fiche, boîtes de confirmation), pas le son ; le MP3 produit est relu par le lecteur pour en mesurer la durée. Fichiers joints : pas sur WebKit-Linux (ENV-FI-01).
import { test, expect } from '../support/fixtures';
import * as A from './aide-audio';

test.describe('Audio : « Modifier le son » @audio', () => {
  test.beforeEach(({ browserName }) => A.sansBlobIndexedDB(test, browserName));

  test('ouvrir par le lecteur : l\'en-tête donne le nom, la durée et stéréo / mono ; « Enregistrer » est éteint tant que rien n\'est modifié @critique', async ({ page, ouvrirAppli }) => {
    await A.ouvrirLecteurAvecFichier(page, ouvrirAppli);
    const ed = await A.ouvrirEditeur(page);
    await expect(A.enteteEditeur(page)).toHaveText('backing_test.mp3 · 0:08.0 · stéréo');
    await expect(A.lectureSelection(ed)).toHaveText('0:08.0');
    await expect(A.enregistrerSon(ed)).toBeDisabled();
    await expect(A.enregistrerSon(ed)).toHaveAttribute('title', /Rien n'est modifié/);
    await expect(ed.getByRole('textbox', { name: 'Nom du nouveau fichier' })).toHaveValue('backing_test (modifié)');
    await expect(ed.getByLabel('Où ranger le son modifié')).toHaveValue('copy');
    await expect(ed.getByLabel('Qualité du MP3')).toHaveValue('128');   // proche du débit de l'original (128 kbit/s)
    // Le lecteur s'est tu : l'éditeur a son propre aperçu.
    await expect.poll(async () => (await A.media(page)).paused).toBe(true);
  });

  test('la forme d\'onde est exacte : dans une minute de silence, dix pics d\'UN SEUL échantillon se voient tous (v303) @critique', async ({ page, ouvrirAppli }) => {
    const sr = 44100, n = sr * 60, b = Buffer.alloc(44 + n * 2);
    b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
    for (let i = 0; i < 10; i++) b.writeInt16LE(30000, 44 + 2 * (sr * 3 + i * (sr * 6 - 7919) + 1));   // une tranche de pixel compte plus de 4 000 échantillons : lire un échantillon sur n en manquerait
    await A.espionnerSon(page);
    await ouvrirAppli({ accueil: 'jamais', etat: A.etatFiche(['Backing']) });
    await A.ouvrirTechnique(page);
    const f = A.fiche(page, 'Backing');
    await A.ajouterFichier(page, f, { name: 'pics.wav', mimeType: 'audio/wav', buffer: b });
    await f.getByTitle(/^Modifier le son \(couper une intro/).click();
    const cv = A.editeur(page).locator('canvas.rec-wave-cv');
    await expect(cv).toBeVisible();
    const pics = () => cv.evaluate((c: HTMLCanvasElement) => {   // colonnes où le signal monte à mi-hauteur au moins (le repère rouge, à 0 s, ne compte pas), regroupées par pic
      const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data, y = Math.round(c.height * 0.2); let nb = 0, avant = false;
      for (let x = Math.round(c.width * 0.02); x < c.width; x++) { const o = (y * c.width + x) * 4, vert = d[o + 3] > 150 && d[o + 1] > d[o] + 60; if (vert && !avant) nb++; avant = vert; }
      return nb;
    });
    await expect.poll(pics).toBe(10);
  });

  test('trois façons d\'ouvrir : le bouton du lecteur, le ciseau de la puce du fichier, le menu « Modifier le son… » du fichier (clic droit) @ordinateur', async ({ page, ouvrirAppli }) => {
    const f = await A.ouvrirLecteurAvecFichier(page, ouvrirAppli);
    await A.fermer(page).click();
    await expect(A.boite(page)).toHaveCount(0);
    // 1. le ciseau sur la puce
    await f.getByTitle(/^Modifier le son \(couper une intro/).click();
    await expect(A.enteteEditeur(page)).toContainText('backing_test.mp3');
    await A.boutonOnde(A.editeur(page), 'Fermer').first().click();   // le bouton « ✕ » (nom « Fermer »)
    await expect(A.editeur(page)).toHaveCount(0);
    // 2. le menu du fichier (clic droit)
    await A.ouvrirMenu(page, f.getByRole('button', { name: /^backing_test\.mp3\b/ }));
    await A.choisirAction(page, 'Modifier le son… (couper, garder une partie)');
    await expect(A.enteteEditeur(page)).toContainText('stéréo');
    await A.boutonOnde(A.editeur(page), 'Fermer').first().click();
    await expect(A.editeur(page)).toHaveCount(0);
    // 3. le bouton du lecteur n'existe que pour un fichier joint (pas pour un lien)
    await f.locator('.exercise-row').getByRole('button', { name: 'Écouter : backing_test.mp3' }).click();
    await expect(A.modifierLeSon(page)).toBeVisible();
  });

  test('« Garder » une partie, « Nouveau fichier » : la sélection fixe la durée, l\'original reste, le nouveau fichier est un MP3 de cette durée @critique', async ({ page, ouvrirAppli }) => {
    const f = await A.ouvrirLecteurAvecFichier(page, ouvrirAppli);
    const ed = await A.ouvrirEditeur(page);
    await A.selectionner(ed, '0:03.000', '0:06.000');
    await expect(A.lectureSelection(ed)).toHaveText('Sélection 0:03.0 → 0:06.0 · 0:03.0');
    await expect(A.enregistrerSon(ed)).toContainText('Enregistrer la sélection (0:03.0)');
    await expect(A.enregistrerSon(ed)).toBeEnabled();
    await A.boutonOnde(ed, 'Garder la sélection').click();
    await expect(A.lectureSelection(ed)).toHaveText('0:03.0');
    await expect(A.boutonOnde(ed, 'Annuler la dernière coupe')).toBeEnabled();
    await A.enregistrerSon(ed).click();
    await expect(A.editeur(page)).toHaveCount(0);
    await expect(page.locator('.toast').filter({ hasText: 'Enregistré dans « Backing » : « backing_test (modifié) » · 0:03.0' })).toBeVisible();
    await expect.poll(async () => (await A.exo(page, 'Backing')).files.map((x: any) => x.name)).toEqual(['backing_test.mp3', 'backing_test (modifié).mp3']);   // AU-02 (v291) : extension gardée
    const [orig, neuf] = (await A.exo(page, 'Backing')).files;
    expect(orig.size).toBe(A.piste().buffer.length);   // l'original n'est pas touché
    expect(neuf.type).toBe('audio/mpeg');
    expect(neuf.size).toBeGreaterThan(10_000);
    expect(neuf.size).toBeLessThan(orig.size);
    // Le nouveau fichier se lit et dure ≈ 3 s. (Le lecteur flottant recouvre la fiche au téléphone : on le ferme avant de toucher la puce.)
    await A.fermer(page).click();
    await A.ouvrirOnglet(f, 'Liens et fichiers');
    await f.getByRole('button', { name: /^backing_test \(modifié\)/ }).click();
    await A.attendreChargement(page);
    await expect.poll(async () => (await A.media(page)).duree).toBeGreaterThan(2.9);
    expect((await A.media(page)).duree).toBeLessThan(3.2);
    await expect(A.duree(page)).toHaveText('0:03');
  });

  test('« Couper » un passage : le son raccourcit de ce passage ; ↶ annule la coupe, et le bouton s\'éteint quand il n\'y a plus rien à annuler', async ({ page, ouvrirAppli }) => {
    await A.ouvrirLecteurAvecFichier(page, ouvrirAppli);
    const ed = await A.ouvrirEditeur(page);
    await expect(A.boutonOnde(ed, 'Annuler la dernière coupe')).toBeDisabled();
    await A.selectionner(ed, '0:02.000', '0:05.000');
    await A.boutonOnde(ed, 'Couper la sélection').click();
    await expect(A.lectureSelection(ed)).toHaveText('0:05.0');   // 8 − 3
    await expect(A.champFin(ed)).toHaveAttribute('placeholder', /^0:05\.0/);   // la durée totale (placeholder du champ « Fin ») a suivi
    await expect(A.enregistrerSon(ed)).toBeEnabled();
    await A.boutonOnde(ed, 'Annuler la dernière coupe').click();
    await expect(A.lectureSelection(ed)).toHaveText('Sélection 0:02.0 → 0:05.0 · 0:03.0');   // la coupe annulée redevient la sélection
    await expect(A.champFin(ed)).toHaveAttribute('placeholder', /^0:08\.0/);
    await expect(A.boutonOnde(ed, 'Annuler la dernière coupe')).toBeDisabled();
    await expect(A.enregistrerSon(ed)).toContainText('Enregistrer la sélection (0:03.0)');   // la sélection est là de nouveau : on pourrait n'enregistrer que ce passage
  });

  test('fermer avec des modifications demande confirmation (« Abandonner les modifications ? ») ; sans modification, la fenêtre se ferme tout de suite @critique', async ({ page, ouvrirAppli }) => {
    await A.ouvrirLecteurAvecFichier(page, ouvrirAppli);
    let ed = await A.ouvrirEditeur(page);
    await A.boutonOnde(ed, 'Fermer').first().click();
    await expect(A.editeur(page)).toHaveCount(0);
    ed = await A.ouvrirEditeur(page);
    await A.selectionner(ed, '0:01.000', '0:04.000');
    await A.boutonOnde(ed, 'Garder la sélection').click();
    await A.boutonOnde(ed, 'Fermer').first().click();
    const boite = page.getByRole('dialog', { name: 'Abandonner les modifications ?' });
    await expect(boite).toBeVisible();
    await expect(boite).toContainText('Le fichier d\'origine n\'est pas touché.');
    await boite.getByRole('button', { name: 'Annuler' }).click();
    await expect(boite).toBeHidden();
    await expect(A.editeur(page)).toBeVisible();
    await expect(A.lectureSelection(ed)).toHaveText('0:03.0');   // la coupe est toujours là
    await A.boutonOnde(ed, 'Fermer').first().click();
    await boite.getByRole('button', { name: 'Abandonner' }).click();
    await expect(A.editeur(page)).toHaveCount(0);
    expect((await A.exo(page, 'Backing')).files).toHaveLength(1);   // rien n'a été enregistré
  });

  test('« Remplacer fichier » : une confirmation, puis l\'original disparaît de la fiche et le nouveau garde son nom @critique', async ({ page, ouvrirAppli }) => {
    const f = await A.ouvrirLecteurAvecFichier(page, ouvrirAppli);
    const ed = await A.ouvrirEditeur(page);
    const idAvant = (await A.exo(page, 'Backing')).files[0].id;
    await ed.getByLabel('Où ranger le son modifié').selectOption('replace');
    await expect(ed.getByRole('textbox', { name: 'Nom du nouveau fichier' })).toHaveValue('backing_test');   // le nom proposé est celui de l'original, sans « (modifié) »
    await A.selectionner(ed, '0:03.000', '0:08.000');
    await A.enregistrerSon(ed).click();
    const boite = page.getByRole('dialog', { name: 'Remplacer l\'original ?' });
    await expect(boite).toBeVisible();
    await expect(boite).toContainText('« backing_test.mp3 » sera remplacé par cette version (0:05.0). L\'original sera supprimé de l\'exercice et du compte.');
    await boite.getByRole('button', { name: 'Annuler' }).click();
    await expect(boite).toBeHidden();
    expect((await A.exo(page, 'Backing')).files).toHaveLength(1);
    await expect(A.editeur(page)).toBeVisible();
    await A.enregistrerSon(ed).click();
    await boite.getByRole('button', { name: 'Remplacer' }).click();
    await expect(A.editeur(page)).toHaveCount(0);
    await expect(page.locator('.toast').filter({ hasText: 'Original remplacé dans « Backing » : « backing_test » · 0:05.0' })).toBeVisible();
    const fichiers = (await A.exo(page, 'Backing')).files;
    expect(fichiers).toHaveLength(1);
    expect(fichiers[0].name).toBe('backing_test.mp3');   // AU-02 (v291) : « Remplacer fichier » ne fait plus perdre « .mp3 »
    expect(fichiers[0].type).toBe('audio/mpeg');
    expect(fichiers[0].id, 'c\'est un NOUVEAU fichier : l\'original a disparu').not.toBe(idAvant);   // (depuis la v291 le nouveau garde le nom « backing_test.mp3 » : on ne peut plus le distinguer par son nom)
    await expect(f.getByRole('button', { name: /^backing_test\.mp3/ })).toHaveCount(1);
    await expect(A.boite(page)).toHaveCount(0);   // le morceau du lecteur n'était qu'un aperçu : plus rien à jouer, le lecteur se referme
  });

  test('« Remplacer fichier » sur un morceau gardé dans la liste de lecture : le lecteur le remplace par le nouveau fichier, à la même place @ordinateur', async ({ page, ouvrirAppli }) => {
    const f = await A.ouvrirLecteurAvecFichier(page, ouvrirAppli);
    await A.ouvrirMenu(page, f.getByRole('button', { name: /^backing_test\.mp3\b/ }));
    await A.choisirAction(page, 'Ajouter à la liste de lecture');
    await expect(A.ongletActif(page)).not.toHaveClass(/\bpreview\b/);
    const ed = await A.ouvrirEditeur(page);
    await ed.getByLabel('Où ranger le son modifié').selectOption('replace');
    await A.selectionner(ed, '0:03.000', '0:08.000');
    await A.enregistrerSon(ed).click();
    await page.getByRole('dialog', { name: 'Remplacer l\'original ?' }).getByRole('button', { name: 'Remplacer' }).click();
    await expect(A.editeur(page)).toHaveCount(0);
    await expect(A.titreLecteur(page)).toHaveText('backing_test.mp3');   // AU-02 (v291)
    await expect(A.ongletActif(page)).not.toHaveClass(/\bpreview\b/);
    await expect.poll(async () => (await A.listeRetenue(page))?.tracks.map((t) => t.meta.name)).toEqual(['backing_test.mp3']);   // AU-02 (v291)
    await A.attendreChargement(page);
    await expect.poll(async () => (await A.media(page)).duree).toBeGreaterThan(4.9);
    expect((await A.media(page)).duree).toBeLessThan(5.3);
  });

  test('« Autre exercice… » : le son modifié est rangé dans l\'exercice choisi, l\'original reste où il est', async ({ page, ouvrirAppli }) => {
    await A.ouvrirLecteurAvecFichier(page, ouvrirAppli, 'backing_test.mp3', { titres: ['Backing', 'Autre'] });
    const ed = await A.ouvrirEditeur(page);
    await A.selectionner(ed, '0:03.000', '0:06.000');
    await ed.getByLabel('Où ranger le son modifié').selectOption('pick');
    const choix = page.locator('.exercise-picker-panel');
    await expect(choix).toContainText('Ranger le son modifié dans…');
    await choix.getByRole('button', { name: 'Tout déplier' }).click();
    await choix.getByText('Autre', { exact: true }).click();
    await expect(ed.getByLabel('Où ranger le son modifié').locator('option:checked')).toHaveText('Autre exercice : « Autre »');
    await A.enregistrerSon(ed).click();
    await expect(A.editeur(page)).toHaveCount(0);
    await expect(page.locator('.toast').filter({ hasText: 'Enregistré dans « Autre » (autre exercice) : « backing_test (modifié) » · 0:03.0' })).toBeVisible();
    expect((await A.exo(page, 'Autre')).files.map((x: any) => x.name)).toEqual(['backing_test (modifié).mp3']);   // AU-02 (v291)
    expect((await A.exo(page, 'Backing')).files.map((x: any) => x.name)).toEqual(['backing_test.mp3']);
  });

  test('qualité du MP3 (128 à 320 kbit/s) : un débit plus haut donne un fichier plus gros ; « Adoucir le début et la fin » est coché d\'office et le choix est retenu', async ({ page, ouvrirAppli }) => {
    await A.ouvrirLecteurAvecFichier(page, ouvrirAppli);
    let ed = await A.ouvrirEditeur(page);
    await expect(ed.getByLabel('Qualité du MP3').locator('option')).toHaveText(['128 kbit/s', '192 kbit/s', '256 kbit/s', '320 kbit/s']);
    const adoucir = ed.getByRole('checkbox', { name: 'Adoucir le début et la fin (5 ms)' });
    await expect(adoucir).toBeChecked();
    await adoucir.uncheck();
    expect(await A.memoire(page, 'trainhub.audioEditFade.v1')).toBe('0');
    await A.selectionner(ed, '0:00.000', '0:05.000');
    await ed.getByLabel('Qualité du MP3').selectOption('320');
    await ed.getByRole('textbox', { name: 'Nom du nouveau fichier' }).fill('haute');
    await A.enregistrerSon(ed).click();
    await expect(A.editeur(page)).toHaveCount(0);
    await expect.poll(async () => (await A.exo(page, 'Backing')).files.length).toBe(2);
    ed = await A.ouvrirEditeur(page);
    await expect(ed.getByRole('checkbox', { name: 'Adoucir le début et la fin (5 ms)' })).not.toBeChecked();   // retenu d'une ouverture à l'autre
    await A.selectionner(ed, '0:00.000', '0:05.000');
    await ed.getByLabel('Qualité du MP3').selectOption('128');
    await ed.getByRole('textbox', { name: 'Nom du nouveau fichier' }).fill('basse');
    await A.enregistrerSon(ed).click();
    await expect(A.editeur(page)).toHaveCount(0);
    await expect.poll(async () => (await A.exo(page, 'Backing')).files.length).toBe(3);
    const tailles = Object.fromEntries((await A.exo(page, 'Backing')).files.map((x: any) => [x.name.replace(/\.mp3$/, ''), x.size]));
    expect(tailles.haute).toBeGreaterThan(tailles.basse * 1.8);   // 320 / 128 ≈ 2,5
  });

  test('à la souris : glisser sur la forme d\'onde pose la sélection, cliquer place le repère, « Début ici » / « Fin ici » les calent sur le repère @ordinateur', async ({ page, ouvrirAppli }) => {
    await A.ouvrirLecteurAvecFichier(page, ouvrirAppli);
    const ed = await A.ouvrirEditeur(page);
    const onde = ed.locator('canvas.rec-wave-cv');
    const r = (await onde.boundingBox())!;
    await page.mouse.move(r.x + r.width * 0.25, r.y + r.height / 2);
    await page.mouse.down();
    await page.mouse.move(r.x + r.width * 0.5, r.y + r.height / 2, { steps: 5 });
    await page.mouse.move(r.x + r.width * 0.75, r.y + r.height / 2, { steps: 5 });
    await page.mouse.up();
    // 25 % → 75 % de 8 s : ≈ 2 s → 6 s (les bords s'aimantent au passage par zéro le plus proche).
    await expect(A.lectureSelection(ed)).toHaveText(/^Sélection 0:0[12]\.\d → 0:0[67]\.\d · 0:0[3-5]\.\d$/);
    await expect(A.enregistrerSon(ed)).toContainText(/^Enregistrer la sélection \(0:0[3-5]\.\d\)$/);
    // Cliquer place le repère (le lecteur de l'éditeur partirait de là) ; « Début ici » / « Fin ici » en font les bords.
    await onde.click({ position: { x: r.width * 0.375, y: 10 } });
    await expect(ed.locator('.rec-wave-headread')).toHaveText(/^Repère 0:0[23]\.\d{3}$/);
    await A.boutonOnde(ed, 'Début ici').click();
    await expect(A.champDebut(ed)).toHaveValue(/^0:0[23]\.\d{3}$/);
    await onde.click({ position: { x: r.width * 0.625, y: 10 } });
    await expect(ed.locator('.rec-wave-headread')).toHaveText(/^Repère 0:0[45]\.\d{3}$/);
    await A.boutonOnde(ed, 'Fin ici').click();
    await expect(A.champFin(ed)).toHaveValue(/^0:0[45]\.\d{3}$/);
    await expect(A.lectureSelection(ed)).toHaveText(/^Sélection 0:0[23]\.\d → 0:0[45]\.\d · 0:0[12]\.\d$/);
    // Un clic en dehors de la sélection la retire (le repère se déplace, plus rien n'est « à garder »).
    await onde.click({ position: { x: r.width * 0.9, y: 10 } });
    await expect(A.lectureSelection(ed)).toHaveText('0:08.0');
  });

  test('au clavier, sur la forme d\'onde : Début / Fin / ← → déplacent le repère (pas de 10 ms) @ordinateur', async ({ page, ouvrirAppli }) => {
    await A.ouvrirLecteurAvecFichier(page, ouvrirAppli);
    const ed = await A.ouvrirEditeur(page);
    const lecture = ed.locator('.rec-wave-headread');
    await ed.locator('canvas.rec-wave-cv').focus();
    await page.keyboard.press('End');
    await expect(lecture).toHaveText(/^Repère 0:08\.04\d$/);   // la fin du son (8,046 s)
    await page.keyboard.press('Home');
    await expect(lecture).toHaveText('Repère 0:00.000');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(lecture).toHaveText('Repère 0:00.020');
    await page.keyboard.press('ArrowLeft');
    await expect(lecture).toHaveText('Repère 0:00.010');
  });

  test('volume et « Normaliser » : modifier le gain compte comme une modification (« Enregistrer » s\'allume), le remettre à 0 dB l\'éteint', async ({ page, ouvrirAppli }) => {
    await A.ouvrirLecteurAvecFichier(page, ouvrirAppli);
    const ed = await A.ouvrirEditeur(page);
    const gain = ed.getByRole('slider', { name: 'Volume de l\'enregistrement (dB)' });
    await expect(gain).toHaveValue('0');
    await gain.fill('6');
    await expect(ed.locator('.rec-wave-vval')).toHaveText('+6 dB');
    await expect(A.enregistrerSon(ed)).toBeEnabled();
    await gain.fill('0');
    await expect(A.enregistrerSon(ed)).toBeDisabled();
    await A.boutonOnde(ed, 'Normaliser').click();
    await expect(A.enregistrerSon(ed)).toBeEnabled();
    await expect(ed.locator('.rec-wave-vval')).not.toHaveText('0 dB');
  });

  test('zoom : « + » rapproche, « − » et « Tout voir » reviennent ; l\'aimantation se retient (« Aimanter ») @ordinateur', async ({ page, ouvrirAppli }) => {
    await A.ouvrirLecteurAvecFichier(page, ouvrirAppli);
    const ed = await A.ouvrirEditeur(page);
    const lecture = ed.locator('.rec-wave-zoomread');
    await expect(lecture).toHaveText('tout le son');
    await expect(A.boutonOnde(ed, 'Dézoomer')).toBeDisabled();
    await A.boutonOnde(ed, /^Zoomer \(autour/).click();
    await expect(lecture).not.toHaveText('tout le son');
    await expect(A.boutonOnde(ed, 'Dézoomer')).toBeEnabled();
    await expect(A.boutonOnde(ed, 'Voir tout le son')).toBeEnabled();
    await A.boutonOnde(ed, 'Voir tout le son').click();
    await expect(lecture).toHaveText('tout le son');
    // Aimanter : allumé d'office, retenu dans `trainhub.audioSnap.v1`.
    const aimant = A.boutonOnde(ed, /^Aimanter/);
    await expect(aimant).toHaveAttribute('aria-pressed', 'true');
    await aimant.click();
    await expect(aimant).toHaveAttribute('aria-pressed', 'false');
    expect(await A.memoire(page, 'trainhub.audioSnap.v1')).toBe('0');
  });

  test('clavier : Espace écoute / arrête l\'aperçu de l\'éditeur (et non le lecteur) ; Ctrl + Z annule la dernière coupe @ordinateur', async ({ page, ouvrirAppli }) => {
    await A.ouvrirLecteurAvecFichier(page, ouvrirAppli);
    const ed = await A.ouvrirEditeur(page);
    const lire = ed.locator('button.rec-wave-play');
    await expect(lire).toHaveText('▶ Écouter');
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    const jouesAvant = (await A.evenements(page, 'play')).length;
    await page.keyboard.press('Space');
    await expect(lire).toHaveText('■ Arrêter');
    await page.keyboard.press('Space');
    await expect(lire).toHaveText('▶ Écouter');
    expect((await A.evenements(page, 'play')).length).toBe(jouesAvant);   // le lecteur n'a pas été relancé par ces Espace
    // Annuler au clavier.
    await A.selectionner(ed, '0:02.000', '0:04.000');
    await A.boutonOnde(ed, 'Couper la sélection').click();
    await expect(A.lectureSelection(ed)).toHaveText('0:06.0');
    await expect(A.champFin(ed)).toHaveAttribute('placeholder', /^0:06\.0/);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press('Control+z');
    await expect(A.champFin(ed)).toHaveAttribute('placeholder', /^0:08\.0/);
    await expect(A.lectureSelection(ed)).toHaveText('Sélection 0:02.0 → 0:04.0 · 0:02.0');
  });

  test('un son de plus de 10 minutes n\'est pas ouvert : un message l\'explique, sans planter @critique', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page);
    await ouvrirAppli({ accueil: 'jamais', etat: A.etatFiche(['Long']) });
    await A.ouvrirTechnique(page);
    const f = A.fiche(page, 'Long');
    const long = { name: 'long.mp3', mimeType: 'audio/mpeg', buffer: (await import('fs')).readFileSync(`${__dirname}/../../playwright/media/long_11min.mp3`) };
    await A.ajouterFichier(page, f, long);
    await f.getByTitle(/^Modifier le son \(couper une intro/).click();
    await expect(A.editeur(page)).toContainText(/Ce son dure 11:\d\d : au-delà de 10 min, il serait trop lourd à modifier sur cet appareil\. Découpe-le d'abord avec un autre logiciel\./);
    await expect(A.enregistrerSon(A.editeur(page))).toBeHidden();   // pas de bande d'onde, pas d'enregistrement possible
  });

  test('un fichier qui n\'est pas du son (octets quelconques nommés .mp3) : « Impossible de lire ce fichier pour le modifier »', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page);
    await ouvrirAppli({ accueil: 'jamais', etat: A.etatFiche(['Faux']) });
    await A.ouvrirTechnique(page);
    const f = A.fiche(page, 'Faux');
    await A.ajouterFichier(page, f, { name: 'faux.mp3', mimeType: 'audio/mpeg', buffer: Buffer.alloc(8192, 9) });
    await f.getByTitle(/^Modifier le son \(couper une intro/).click();
    await expect(A.editeur(page)).toContainText('Impossible de lire ce fichier pour le modifier (format non pris en charge par ce navigateur).');
  });

  test('le nom enregistré du son produit garde une extension (« backing_test (modifié).mp3 »), comme celui de l\'original @ordinateur', async ({ page, ouvrirAppli }) => {
    // AU-02 (mineur) : le son issu de « Modifier le son » est rangé sous un nom SANS extension (« backing_test (modifié) », alors que l'original est « backing_test.mp3 ») ; « Remplacer fichier » fait perdre
    // « .mp3 » à l'original, l'enregistreur aussi (« Enregistrement 13 déc. 14:50 »). Conséquence mesurée sur Chromium : « Enregistrer le fichier… » télécharge « backing_test (modifié) » sans « .mp3 », que le système
    // ne saura pas ouvrir (Firefox, lui, ajoute l'extension d'après le type). On vérifie donc le NOM ENREGISTRÉ, identique sur tous les navigateurs.
    const f = await A.ouvrirLecteurAvecFichier(page, ouvrirAppli);
    const ed = await A.ouvrirEditeur(page);
    await A.selectionner(ed, '0:03.000', '0:06.000');
    await A.enregistrerSon(ed).click();
    await expect(A.editeur(page)).toHaveCount(0);
    await expect.poll(async () => (await A.exo(page, 'Backing')).files.length).toBe(2);
    expect((await A.exo(page, 'Backing')).files.map((x: any) => x.name)).toEqual(['backing_test.mp3', 'backing_test (modifié).mp3']);
    await A.ouvrirOnglet(f, 'Liens et fichiers');
    await expect(f.getByRole('button', { name: /^backing_test \(modifié\)\.mp3/ })).toBeVisible();
  });
});
