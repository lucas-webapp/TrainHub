// MODULE « audio » — ENREGISTREUR, LES PARCOURS QUI MANQUAIENT (25/12/2026, faux micro) : refaire une prise et revenir à la précédente, annuler le décompte, garder le clic du métronome,
// choisir l'entrée, réécouter, enregistrer seulement la sélection, couper puis annuler, ranger dans un nouvel exercice d'un dossier, retrouver ses prises dans la liste (écouter, renommer, voir),
// fermer avec une prise en attente. On vérifie l'état, jamais le son (le faux micro ne joue qu'un bip).
import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import * as A from './aide-audio';

const depart = (titres = ['Gamme', 'Arpèges']) => ({ accueil: 'jamais' as const, etat: A.etatFiche(titres) });
const demarrer = async (page: Page, ouvrirAppli: (o?: any) => Promise<Page>) => { await A.espionnerSon(page); await ouvrirAppli(depart()); return A.ouvrirEnregistreur(page); };
const bornes = (rec: Locator) => rec.locator('.rec-wave-edges input');
/** Pose une sélection de `a` à `b` secondes par les champs « début » et « fin » (même chemin au doigt et à la souris). */
async function selectionner(rec: Locator, a: string, b: string) {
  await bornes(rec).nth(1).fill(b); await bornes(rec).nth(1).press('Enter');
  await bornes(rec).nth(0).fill(a); await bornes(rec).nth(0).press('Enter');
}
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
    await rec.getByRole('checkbox', { name: 'Métronome' }).check();
    await rec.getByLabel('Tempo du métronome (BPM)').fill('60');
    await rec.getByLabel('Tempo du métronome (BPM)').press('Enter');
    await A.declencheur(rec).click();
    await expect(A.declencheur(rec)).toHaveAttribute('aria-label', 'Annuler le décompte');
    await A.declencheur(rec).click();
    await expect(A.declencheur(rec)).toHaveAttribute('aria-label', 'Enregistrer une prise');
    await expect(A.priseEditable(rec)).toBeHidden();
    await expect(A.tempsPrise(rec)).toHaveText('00:00');
    await expect.poll(() => A.lignesDuJournal(page, /métronome arrêté/)).not.toHaveLength(0);
  });

  test('sans décompte, avec « Garder le clic » : la prise part tout de suite et les choix sont retenus après rechargement', async ({ page, ouvrirAppli }) => {
    const rec = await demarrer(page, ouvrirAppli);
    await rec.getByRole('checkbox', { name: 'Métronome' }).check();
    await rec.getByRole('checkbox', { name: 'Décompte' }).uncheck();
    await rec.getByRole('checkbox', { name: 'Garder le clic' }).check();
    await A.priseDe(page, rec, 2);
    expect(await A.dureeDeLaPrise(rec)).toBeGreaterThan(0);
    await page.reload();
    const rec2 = await A.ouvrirEnregistreur(page);
    await rec2.locator('.rec-setup').evaluate((d: HTMLDetailsElement) => { d.open = true; });
    await expect(rec2.getByRole('checkbox', { name: 'Métronome' })).toBeChecked();
    await expect(rec2.getByRole('checkbox', { name: 'Décompte' })).not.toBeChecked();
    await expect(rec2.getByRole('checkbox', { name: 'Garder le clic' })).toBeChecked();
  });

  test('choisir une autre entrée : elle est demandée au navigateur, retenue, et la prise marche', async ({ page, ouvrirAppli }) => {
    const rec = await demarrer(page, ouvrirAppli), entrees = rec.getByLabel('Entrée audio (micro ou carte son)');
    await expect(entrees.locator('option')).not.toHaveCount(1);
    const avant = (await A.appelsMicro(page)).length;
    await entrees.selectOption({ index: 1 });
    await expect.poll(async () => (await A.appelsMicro(page)).length).toBeGreaterThan(avant);
    const choix = await entrees.inputValue();
    expect(choix).not.toBe('');
    await expect(A.declencheur(rec)).toHaveAttribute('aria-label', 'Enregistrer une prise');
    await A.priseDe(page, rec, 2);
    await expect(entrees).toHaveValue(choix);
  });

  test('réécouter : « Écouter » devient « Stop » puis revient ; refaire une prise pendant l\'écoute coupe l\'écoute', async ({ page, ouvrirAppli }) => {
    const rec = await demarrer(page, ouvrirAppli), lire = rec.locator('.rec-wave-play');
    await A.priseDe(page, rec, 3);
    const repos = await lire.innerText();
    await rec.getByRole('button', { name: /Boucle/ }).click();
    await lire.or(rec.getByRole('button', { name: /Boucle/ })).first().click();
    await expect.poll(() => lire.innerText()).not.toBe(repos);
    await A.priseDe(page, rec, 2);   // (une prise d'une fraction de seconde n'a pas toujours de forme d'onde : le lecteur du navigateur la remplace)
    await expect(lire).toHaveText(repos);
  });

  test('avec une sélection, le bouton annonce « Enregistrer la sélection » et seul ce morceau est rangé @critique', async ({ page, ouvrirAppli }) => {
    const rec = await demarrer(page, ouvrirAppli);
    await A.priseDe(page, rec, 4);
    const entiere = await A.dureeDeLaPrise(rec);
    await selectionner(rec, '0:00.200', '0:00.800');
    await expect(rec.locator('.rec-save')).toHaveText(/^Enregistrer la sélection \(0:00\.[56]\)$/);
    await A.destinationPrise(rec).selectOption('lib');
    await A.nomPrise(rec).fill('Morceau');
    await rec.locator('.rec-save').click();
    await expect(page.locator('.toast').filter({ hasText: '« Morceau »' })).toBeVisible();
    const f = (await chapitre(page, 'Mes enregistrements')).exercises[0].files[0];
    expect(entiere).toBeGreaterThan(0.8);
    expect(f.size, 'un MP3 de 0,6 s, pas de toute la prise').toBeLessThan(40000);
  });

  test('couper une partie puis « Annuler la dernière coupe » rend la durée d\'origine', async ({ page, ouvrirAppli }) => {
    const rec = await demarrer(page, ouvrirAppli);
    await A.priseDe(page, rec, 4);
    const duree = () => A.dureeDeLaPrise(rec);
    const entiere = await duree();
    await selectionner(rec, '0:00.200', '0:00.800');
    await rec.getByRole('button', { name: 'Couper la sélection' }).click();
    await expect.poll(duree).toBeCloseTo(entiere - 0.6, 1);
    await rec.getByRole('button', { name: 'Annuler la dernière coupe' }).click();
    await expect(rec.getByRole('button', { name: 'Annuler la dernière coupe' })).toBeDisabled();
    await rec.getByRole('button', { name: 'Tout sélectionner' }).click();
    await expect.poll(duree).toBeCloseTo(entiere, 1);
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

  test('« Mes enregistrements » : la liste renomme la prise (exercice et fichier), l\'écoute et y conduit @critique', async ({ page, ouvrirAppli }) => {
    const rec = await demarrer(page, ouvrirAppli);
    await A.priseDe(page, rec, 2);
    await A.destinationPrise(rec).selectOption('lib');
    await A.nomPrise(rec).fill('Essai');
    await A.enregistrerSon(rec).click();
    const liste = rec.locator('.rec-lib');
    await expect(liste).toContainText('Mes enregistrements (1)');
    await liste.locator('summary').click();
    const nom = liste.getByLabel('Nom de l\'enregistrement');
    await expect(nom).toHaveValue('Essai');
    await nom.fill('Riff en mi');
    await nom.press('Enter');
    await expect.poll(async () => { const e = (await chapitre(page, 'Mes enregistrements')).exercises[0]; return [e.title, e.files[0].name.replace(/\.mp3$/, '')]; }).toEqual(['Riff en mi', 'Riff en mi']);
    await liste.getByRole('button', { name: 'Écouter Riff en mi' }).click();
    await expect(page.locator('.audio-player').first()).toBeVisible();
    await liste.getByRole('button', { name: 'Voir Riff en mi dans le dossier' }).click();
    await expect(page.locator('#breadcrumb')).toContainText('Mes enregistrements');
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
