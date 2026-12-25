// MODULE « audio » — ENREGISTREUR, LES PARCOURS QUI MANQUAIENT (25/12/2026, faux micro) : refaire une prise et revenir à la précédente, annuler le décompte, garder le clic du métronome,
// choisir l'entrée, réécouter, raccourcir et reprendre la prise entière, passage choisi puis oublié, enlever puis annuler, signal continu, ranger dans un nouvel exercice d'un dossier, retrouver ses prises dans la liste (écouter, renommer, voir),
// fermer avec une prise en attente. On vérifie l'état, jamais le son (le faux micro ne joue qu'un bip).
import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import * as A from './aide-audio';

const depart = (titres = ['Gamme', 'Arpèges']) => ({ accueil: 'jamais' as const, etat: A.etatFiche(titres) });
const demarrer = async (page: Page, ouvrirAppli: (o?: any) => Promise<Page>) => { await A.espionnerSon(page); await ouvrirAppli(depart()); return A.ouvrirEnregistreur(page); };
const champ = (rec: Locator, nom: RegExp) => rec.getByRole('textbox', { name: nom });
async function poser(rec: Locator, quoi: string, a: string, b: string) {
  await champ(rec, new RegExp(`^Fin ${quoi}`)).fill(b); await champ(rec, new RegExp(`^Fin ${quoi}`)).press('Enter');
  await champ(rec, new RegExp(`^Début ${quoi}`)).fill(a); await champ(rec, new RegExp(`^Début ${quoi}`)).press('Enter');
}
/** « Raccourcir » : garde de `a` à `b` (champs au millième, même chemin au doigt et à la souris). */
async function raccourcir(rec: Locator, a: string, b: string) { await rec.getByRole('button', { name: 'Raccourcir' }).click(); await poser(rec, 'de la prise gardée', a, b); }
/** « Retouches fines » : choisit un passage de `a` à `b`. */
async function choisirPassage(rec: Locator, a: string, b: string) { await A.deplier(rec, '.rec-fine'); await poser(rec, 'du passage', a, b); }
const chapitre = async (page: Page, nom: string) => (await A.lireEtat(page)).instruments[0].categories.find((c: any) => c.name === nom);

test.describe('Audio : enregistreur, parcours complets @audio @micro', () => {
  test('refaire une prise ne perd pas la première : « ↶ Prise précédente » l\'échange avec la nouvelle, avec son nom @critique', async ({ page, ouvrirAppli }) => {
    const rec = await demarrer(page, ouvrirAppli), precedente = rec.locator('.rec-prev');
    await A.priseDe(page, rec, 2);
    await expect(precedente).toBeHidden();
    await A.nomPrise(rec).fill('Première');
    await A.priseDe(page, rec, 2);
    await A.nomPrise(rec).fill('Deuxième');
    await expect(precedente).toHaveText(/^↶ Prise précédente \(00:0\d\)$/);
    await precedente.click();
    await expect(A.nomPrise(rec)).toHaveValue('Première');
    await precedente.click();
    await expect(A.nomPrise(rec)).toHaveValue('Deuxième');
  });

  test('annuler le décompte (le même bouton) : rien n\'est enregistré et le métronome s\'arrête @critique', async ({ page, ouvrirAppli }) => {
    const rec = await demarrer(page, ouvrirAppli);
    await A.deplier(rec, '.rec-setup');
    await rec.getByRole('checkbox', { name: 'Métronome' }).check();
    await rec.getByLabel('Tempo du métronome (BPM)').fill('60');
    await rec.getByLabel('Tempo du métronome (BPM)').press('Enter');
    await A.declencheur(rec).click();
    await expect(A.declencheur(rec)).toHaveText('Annuler le décompte');
    await A.declencheur(rec).click();
    await expect(A.declencheur(rec)).toHaveText('S\'enregistrer');
    await expect(A.priseEditable(rec)).toBeHidden();
    await expect(A.tempsPrise(rec)).toHaveText('00:00');
    await expect.poll(() => A.lignesDuJournal(page, /métronome arrêté/)).not.toHaveLength(0);
  });

  test('sans décompte, avec « Garder le clic » : la prise part tout de suite et les choix sont retenus après rechargement', async ({ page, ouvrirAppli }) => {
    const rec = await demarrer(page, ouvrirAppli);
    await A.deplier(rec, '.rec-setup');
    await rec.getByRole('checkbox', { name: 'Métronome' }).check();
    await rec.getByRole('checkbox', { name: 'Décompte' }).uncheck();
    await rec.getByRole('checkbox', { name: 'Garder le clic' }).check();
    await A.priseDe(page, rec, 2);
    expect(await A.dureeDeLaPrise(rec)).toBeGreaterThan(0);
    await page.reload();
    const rec2 = await A.ouvrirEnregistreur(page);
    // la prise d'avant attend toujours d'être rangée : « Recommencer » ramène à l'écran de départ, où les réglages sont restés dépliés
    await rec2.getByRole('button', { name: 'Recommencer' }).click();
    await expect(rec2.locator('.rec-setup')).toHaveAttribute('open', '');
    await expect(rec2.getByRole('checkbox', { name: 'Métronome' })).toBeChecked();
    await expect(rec2.getByRole('checkbox', { name: 'Décompte' })).not.toBeChecked();
    await expect(rec2.getByRole('checkbox', { name: 'Garder le clic' })).toBeChecked();
  });

  test('choisir une autre entrée : elle est demandée au navigateur, retenue, et la prise marche', async ({ page, ouvrirAppli }) => {
    const rec = await demarrer(page, ouvrirAppli), entrees = rec.getByLabel('Entrée audio (micro ou carte son)');
    await A.deplier(rec, '.rec-setup');
    await expect(entrees.locator('option')).not.toHaveCount(1);
    const avant = (await A.appelsMicro(page)).length;
    await entrees.selectOption({ index: 1 });
    await expect.poll(async () => (await A.appelsMicro(page)).length).toBeGreaterThan(avant);
    const choix = await entrees.inputValue();
    expect(choix).not.toBe('');
    await expect(A.declencheur(rec)).toHaveText('S\'enregistrer');
    await A.priseDe(page, rec, 2);
    await expect(entrees).toHaveValue(choix);
  });

  test('réécouter : le bouton devient « Arrêter » puis revient ; « Recommencer » pendant l\'écoute la coupe', async ({ page, ouvrirAppli }) => {
    const rec = await demarrer(page, ouvrirAppli), lire = rec.locator('.rec-wave-play');
    await A.priseDe(page, rec, 3);
    await A.deplier(rec, '.rec-fine');
    await rec.getByRole('button', { name: /En boucle/ }).click();
    await lire.click();
    await expect(lire).toHaveText('■ Arrêter');
    await A.priseDe(page, rec, 2);
    await expect(lire).toHaveText('▶ Réécouter');
    await expect(rec.locator('.rec-fine'), 'une nouvelle prise s\'ouvre sur l\'essentiel').not.toHaveAttribute('open', '');
  });

  test('« Raccourcir » : la durée gardée est annoncée, seul ce morceau est rangé, et la prise entière se reprend ensuite, même après rechargement @critique', async ({ page, ouvrirAppli }) => {
    const rec = await demarrer(page, ouvrirAppli);
    await A.priseDe(page, rec, 4);
    const entiere = await A.dureeDeLaPrise(rec);
    expect(entiere).toBeGreaterThan(0.8);
    await raccourcir(rec, '0:00.200', '0:00.800');
    await expect(A.lectureSelection(rec)).toHaveText(/^Gardé : 0:00\.[56] sur /);
    await expect(rec.locator('.rec-save')).toHaveText(/^Ranger la prise \(0:00\.[56]\)$/);
    await A.destinationPrise(rec).selectOption('lib');
    await A.nomPrise(rec).fill('Morceau');
    await rec.locator('.rec-save').click();
    await expect(A.priseRangee(rec)).toContainText('« Morceau » : rangée dans « Mes enregistrements »');
    const f = (await chapitre(page, 'Mes enregistrements')).exercises[0].files[0];
    expect(f.size, 'un MP3 de 0,6 s, pas de toute la prise').toBeLessThan(40000);
    // la prise entière est gardée sur l'appareil : elle revient comme une prise neuve, le fichier rangé ne bouge pas
    await page.reload();
    const rec2 = await A.ouvrirEnregistreur(page);
    await A.deplier(rec2, '.rec-lib');
    await rec2.getByRole('button', { name: 'Prise entière de Morceau' }).click();
    await expect(A.nomPrise(rec2)).toHaveValue('Morceau (entière)');
    await expect.poll(() => A.dureeDeLaPrise(rec2)).toBeCloseTo(entiere, 1);
    expect((await chapitre(page, 'Mes enregistrements')).exercises[0].files[0].size).toBe(f.size);
  });

  test('« Remettre entier » annule « Raccourcir » : toute la prise est de nouveau gardée', async ({ page, ouvrirAppli }) => {
    const rec = await demarrer(page, ouvrirAppli);
    await A.priseDe(page, rec, 3);
    await raccourcir(rec, '0:00.200', '0:00.600');
    await expect(rec.locator('.rec-save')).toHaveText(/\(0:00\.4\)$/);
    await rec.getByRole('button', { name: 'Remettre entier' }).click();
    await expect(rec.locator('.rec-save')).toHaveText('Ranger la prise');
    await expect(A.lectureSelection(rec)).toHaveText(/^Toute la prise : /);
  });

  test('tirer les bords verts à la souris raccourcit ; sans « Retouches fines », glisser sur le dessin ne sélectionne rien @critique @ordinateur', async ({ page, ouvrirAppli }) => {
    const rec = await demarrer(page, ouvrirAppli), cv = rec.locator('canvas.rec-wave-cv');
    await A.priseDe(page, rec, 4);
    const glisser = async (de: number, a: number) => { const b = (await cv.boundingBox())!, y = b.y + b.height / 2; await page.mouse.move(b.x + de * b.width, y); await page.mouse.down(); await page.mouse.move(b.x + a * b.width, y, { steps: 6 }); await page.mouse.up(); };
    await glisser(0.3, 0.6);
    await expect(rec.locator('.rec-save')).toHaveText('Ranger la prise');
    await rec.getByRole('button', { name: 'Raccourcir' }).click();
    await glisser(0.005, 0.25);
    await glisser(0.995, 0.75);
    const total = await A.dureeDeLaPrise(rec), garde = Number(/\(0:0(\d\.\d)\)/.exec(await rec.locator('.rec-save').innerText())![1]);
    expect(garde).toBeGreaterThan(total * 0.42);
    expect(garde).toBeLessThan(total * 0.58);
  });

  test('un passage choisi dans « Retouches fines » puis oublié ne fait RIEN perdre : toute la prise est rangée @critique', async ({ page, ouvrirAppli }) => {
    const rec = await demarrer(page, ouvrirAppli);
    await A.priseDe(page, rec, 4);
    const entiere = await A.dureeDeLaPrise(rec);
    await choisirPassage(rec, '0:00.200', '0:00.600');
    await expect(rec.locator('.rec-fine-info')).toHaveText(/^Passage : 0:00\.2 → 0:00\.6/);
    await expect(rec.locator('.rec-save')).toHaveText('Ranger la prise');
    await A.destinationPrise(rec).selectOption('lib');
    await A.nomPrise(rec).fill('Entière');
    await rec.locator('.rec-save').click();
    await expect(A.priseRangee(rec)).toBeVisible();
    const f = (await chapitre(page, 'Mes enregistrements')).exercises[0].files[0];
    expect(f.size, 'MP3 à 128 kbit/s : 16 ko par seconde, toute la prise y est').toBeGreaterThan(entiere * 16000 * 0.9);
    await expect(A.priseRangee(rec).getByRole('button', { name: 'Reprendre la prise entière' }), 'rien n\'a été retiré : pas d\'original à reprendre').toHaveCount(0);
  });

  test('« Enlever ce passage » puis « Annuler » rend la durée d\'origine ; « Ne garder que ce passage » pose les bords autour', async ({ page, ouvrirAppli }) => {
    const rec = await demarrer(page, ouvrirAppli);
    await A.priseDe(page, rec, 4);
    const duree = () => A.dureeDeLaPrise(rec);
    const entiere = await duree();
    await choisirPassage(rec, '0:00.200', '0:00.800');
    await rec.getByRole('button', { name: 'Enlever ce passage' }).click();
    await expect.poll(duree).toBeCloseTo(entiere - 0.6, 1);
    await rec.getByRole('button', { name: 'Annuler la dernière coupe' }).click();
    await expect(rec.getByRole('button', { name: 'Annuler la dernière coupe' })).toBeDisabled();
    await expect.poll(duree).toBeCloseTo(entiere, 1);
    await rec.getByRole('button', { name: 'Ne garder que ce passage' }).click();
    await expect(rec.locator('.rec-save')).toHaveText(/^Ranger la prise \(0:00\.[56]\)$/);
    await expect(rec.getByRole('button', { name: 'Remettre entier' })).toBeVisible();
  });

  test('le gros bouton de chaque étape est toujours visible, sans défiler, même sur un écran bas @critique', async ({ page, ouvrirAppli }) => {
    await page.setViewportSize({ width: page.viewportSize()!.width, height: 600 });
    const rec = await demarrer(page, ouvrirAppli);
    await expect(A.declencheur(rec)).toBeInViewport({ ratio: 1 });
    await A.declencheur(rec).click();
    await expect(A.declencheur(rec)).toHaveText('Arrêter');
    await expect(A.declencheur(rec)).toBeInViewport({ ratio: 1 });
    await expect(rec.locator('.rec-setup'), 'pendant la prise : le temps, le signal, « Arrêter »').toBeHidden();
    await expect.poll(() => A.tempsPrise(rec).innerText()).toMatch(/^00:0[2-9]$/);
    await A.declencheur(rec).click();
    const ranger = rec.locator('.rec-save');
    await expect(ranger).toBeInViewport({ ratio: 1 });
    await expect(A.declencheur(rec)).toBeHidden();
    await rec.getByRole('button', { name: 'Raccourcir' }).click();
    await A.deplier(rec, '.rec-fine');
    await expect(ranger).toBeInViewport({ ratio: 1 });
    await expect(rec.getByRole('button', { name: 'Fermer l\'enregistreur' })).toBeInViewport({ ratio: 1 });
  });

  test('pendant la prise, le dessin est le signal lui-même : une forme continue, sans bâtons ni trous @critique', async ({ page, ouvrirAppli }) => {
    const rec = await demarrer(page, ouvrirAppli);
    await A.declencheur(rec).click();
    await expect.poll(() => A.tempsPrise(rec).innerText()).toMatch(/^00:0[4-9]$/);
    // sur les deux dernières secondes : chaque colonne de pixels porte du signal (les anciens bâtons laissaient un vide entre deux)
    const vides = () => rec.locator('canvas.rec-live-cv').evaluate((cv: HTMLCanvasElement) => {
      const k = cv.width / cv.getBoundingClientRect().width, x1 = Math.round(cv.width - 14 * k), x0 = Math.round(x1 - 150 * k), d = cv.getContext('2d')!.getImageData(x0, 0, x1 - x0, cv.height).data, w = x1 - x0;
      let n = 0; for (let x = 0; x < w; x++) { let plein = false; for (let y = 0; y < cv.height && !plein; y++) plein = d[(y * w + x) * 4 + 3] > 150; if (!plein) n++; } return n;
    });
    await expect.poll(vides).toBe(0);
    await A.declencheur(rec).click();
    await expect(A.priseEditable(rec)).toBeVisible();
  });

  test('« Nouvel exercice dans un dossier… » : l\'exercice est créé dans le dossier choisi, avec la prise', async ({ page, ouvrirAppli }) => {
    const rec = await demarrer(page, ouvrirAppli);
    await A.priseDe(page, rec, 2);
    await A.nomPrise(rec).fill('Idée de riff');
    const nomChapitre = (await A.lireEtat(page)).instruments[0].categories[0].name;
    await A.destinationPrise(rec).selectOption('folder');
    const choix = page.locator('.folder-picker-panel');
    await expect(choix).toBeVisible();
    await choix.getByRole('button', { name: nomChapitre }).first().click();
    await expect(choix).toBeHidden();
    await expect(A.destinationPrise(rec).locator('option:checked')).toHaveText(`Nouvel exercice dans « ${nomChapitre} »`);
    await A.enregistrerSon(rec).click();
    await expect.poll(async () => (await chapitre(page, nomChapitre)).exercises.map((e: any) => e.title)).toContain('Idée de riff');
  });

  test('renoncer à choisir un exercice (Échap) remet le choix d\'avant', async ({ page, ouvrirAppli }) => {
    const rec = await demarrer(page, ouvrirAppli);
    await A.priseDe(page, rec, 2);
    await A.destinationPrise(rec).selectOption('lib');
    for (const [mode, fen] of [['pick', '.exercise-picker-panel'], ['folder', '.folder-picker-panel']]) {
      await A.destinationPrise(rec).selectOption(mode);
      await expect(page.locator(fen)).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator(fen)).toHaveCount(0);
      await expect(A.destinationPrise(rec), `après avoir renoncé (${mode})`).toHaveValue('lib');
    }
  });

  test('« Mes prises » : une prise rangée dans un exercice y figure aussi ; on la renomme, on la réécoute, on va à son exercice @critique', async ({ page, ouvrirAppli }) => {
    const rec = await demarrer(page, ouvrirAppli);
    await A.priseDe(page, rec, 2);
    await A.destinationPrise(rec).selectOption('lib');
    await A.nomPrise(rec).fill('Essai');
    await A.enregistrerSon(rec).click();
    await expect(A.priseRangee(rec)).toContainText('« Essai »');
    await A.priseDe(page, rec, 2);
    await A.destinationPrise(rec).selectOption('pick');
    const choix = page.locator('.exercise-picker-panel');
    await choix.getByRole('button', { name: 'Tout déplier' }).click();
    await choix.getByText('Arpèges', { exact: true }).click();
    await A.nomPrise(rec).fill('Dans l\'exercice');
    await A.enregistrerSon(rec).click();
    const liste = rec.locator('.rec-lib');
    await expect(liste).toContainText('Mes prises (2)');
    await A.deplier(rec, '.rec-lib');
    await expect(liste.locator('.rec-lib-where').first()).toContainText('Arpèges');
    const noms = liste.getByLabel('Nom de l\'enregistrement');
    await expect(noms.nth(0)).toHaveValue('Dans l\'exercice');
    // rangée dans un exercice : seul le nom du fichier change, pas le titre de l'exercice
    await noms.nth(0).fill('Arpège propre');
    await noms.nth(0).press('Enter');
    await expect.poll(async () => (await A.exo(page, 'Arpèges')).files.map((f: any) => f.name)).toEqual(['Arpège propre.mp3']);
    // rangée dans « Mes enregistrements » : l'exercice et le fichier prennent le nom
    await expect(noms.nth(1)).toHaveValue('Essai');
    await noms.nth(1).fill('Riff en mi');
    await noms.nth(1).press('Enter');
    await expect.poll(async () => { const e = (await chapitre(page, 'Mes enregistrements')).exercises[0]; return [e.title, e.files[0].name]; }).toEqual(['Riff en mi', 'Riff en mi.mp3']);
    await liste.getByRole('button', { name: 'Réécouter Riff en mi' }).click();
    await expect(page.locator('.audio-player').first()).toBeVisible();
    await liste.getByRole('button', { name: 'Voir l\'exercice de Arpège propre' }).click();
    await expect(A.fiche(page, 'Arpèges')).toBeVisible();
  });

  test('fermer avec une prise en attente : le bouton de la barre le signale, le micro est rendu, la prise revient à la réouverture @critique', async ({ page, ouvrirAppli }) => {
    const rec = await demarrer(page, ouvrirAppli);
    await A.priseDe(page, rec, 2);
    await A.nomPrise(rec).fill('À ranger');
    await rec.getByRole('button', { name: 'Fermer l\'enregistreur' }).click();
    await expect(A.enregistreur(page)).toHaveCount(0);
    await expect(A.boutonEnregistreur(page)).toHaveClass(/rec-pending/);
    await expect.poll(() => A.pistesMicroActives(page)).toBe(0);
    const rec2 = await A.ouvrirEnregistreur(page);
    await expect(A.priseEditable(rec2)).toBeVisible();
    await expect(A.nomPrise(rec2)).toHaveValue('À ranger');
  });
});
