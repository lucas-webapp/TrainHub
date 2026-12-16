// MODULE « parametres » — COULEURS DES CHAPITRES : quatre jeux (Flashy, Pâle, Sobre, Monochrome), teinte du monochrome (12 teintes + gris).
// Le choix recolore AUSSI les chapitres existants (c'est écrit sur la carte) et se range dans l'état synchronisé (`settings.appearance`), pas dans la mémoire de l'appareil.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import * as P from './aide-parametres';

// Les jeux fixes, tels que l'appli les annonce (six couleurs chacun, rangées dans l'ordre des chapitres).
const JEUX: Record<string, { nom: string; aide: string; couleurs: string[] }> = {
  flashy: { nom: 'Flashy', aide: 'Couleurs vives et saturées', couleurs: ['#00e676', '#a259ff', '#ff3d9a', '#00d9ff', '#ff9100', '#ff4d4d'] },
  pale: { nom: 'Pâle', aide: 'Tons pastel, très doux', couleurs: ['#a5c8ff', '#ffb8d1', '#c5f0a4', '#ffd3a5', '#d4b8ff', '#9be8e1'] },
  sobre: { nom: 'Sobre', aide: 'Teintes discrètes et sourdes', couleurs: ['#7f93b5', '#7ea58a', '#b98b6a', '#a58ab0', '#b8a05e', '#6f9c9f'] },
};
const TEINTES = [25, 55, 85, 110, 145, 175, 205, 235, 265, 295, 325, 355];
// Clarté (OKLCH) des six nuances du jeu monochrome, dans l'ordre des chapitres.
const CLARTES = [0.66, 0.94, 0.74, 0.86, 0.62, 0.74];

const jeu = (page: Page, cle: string) => P.pageOuverte(page).locator(`.settings-scheme[data-scheme="${cle}"]`);
const teinte = (page: Page, h: number) => P.pageOuverte(page).locator(`.settings-hue[data-hue="${h}"]`);
const rangeeTeintes = (page: Page) => P.pageOuverte(page).locator('.settings-hues');
/** Couleur des lignes de chapitre de la colonne (variable `--rc`, posée par l'appli), dans l'ordre. */
const couleursColonne = (page: Page) => page.locator('#sidebar-tree .tree-row-d0:not(.tree-row-fixed)').evaluateAll((l) => l.map((e) => (e as HTMLElement).style.getPropertyValue('--rc').trim().toLowerCase()));

test.describe('Paramètres : couleurs des chapitres @parametres', () => {
  test('quatre jeux dans l\'ordre, avec leur description et leurs pastilles ; Flashy est le départ @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatChapitres() });
    await P.ouvrirReglages(page, 'Affichage');
    const boutons = P.pageOuverte(page).locator('.settings-scheme');
    expect(await boutons.evaluateAll((l) => l.map((e) => (e as HTMLElement).dataset.scheme))).toEqual(['flashy', 'pale', 'sobre', 'mono']);
    expect(await boutons.locator('.settings-scheme-name').allTextContents()).toEqual(['Flashy', 'Pâle', 'Sobre', 'Monochrome']);
    expect(await boutons.locator('.settings-field-hint').allTextContents()).toEqual(['Couleurs vives et saturées', 'Tons pastel, très doux', 'Teintes discrètes et sourdes', 'Une teinte, six nuances']);
    for (const [cle, j] of Object.entries(JEUX)) {
      const pastilles = await jeu(page, cle).locator('.settings-scheme-dots span').evaluateAll((l) => l.map((e) => (e as HTMLElement).style.background));
      expect(pastilles.map(P.enHex), `aperçu de ${j.nom}`).toEqual(j.couleurs);
    }
    await expect(jeu(page, 'flashy')).toHaveAttribute('aria-checked', 'true');
    for (const c of ['pale', 'sobre', 'mono']) await expect(jeu(page, c)).toHaveAttribute('aria-checked', 'false');
  });

  for (const [cle, j] of Object.entries(JEUX)) {
    test(`choisir « ${j.nom} » recolore tous les chapitres existants (état, colonne, pastille cochée) et le choix est enregistré @critique`, async ({ page, ouvrirAppli }) => {
      await ouvrirAppli({ etat: P.etatChapitres(6) });
      await P.ouvrirReglages(page, 'Affichage');
      if (cle === 'flashy') await jeu(page, 'pale').click();   // Flashy est déjà le jeu de départ : on part d'un autre pour voir le retour
      await jeu(page, cle).click();
      await expect(jeu(page, cle)).toHaveAttribute('aria-checked', 'true');
      await expect(P.pageOuverte(page).locator('.settings-scheme[aria-checked=true]')).toHaveCount(1);
      await expect.poll(() => P.couleursEnregistrees(page)).toEqual(j.couleurs);
      expect((await P.apparenceEnregistree(page)).colorScheme).toBe(cle);
      expect(await couleursColonne(page)).toEqual(j.couleurs);
    });
  }

  test('au-delà de six chapitres, les couleurs reviennent au début du jeu (le 7ᵉ reprend la 1ʳᵉ, le 8ᵉ la 2ᵉ)', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatChapitres(8) });
    await P.ouvrirReglages(page, 'Affichage');
    await jeu(page, 'sobre').click();
    const c = JEUX.sobre.couleurs;
    await expect.poll(() => P.couleursEnregistrees(page)).toEqual([...c, c[0], c[1]]);
  });

  test('la teinte du jeu monochrome ne se choisit que pour le monochrome : la rangée n\'apparaît qu\'avec lui @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatChapitres() });
    await P.ouvrirReglages(page, 'Affichage');
    await expect(rangeeTeintes(page)).toBeHidden();
    await expect(P.pageOuverte(page).getByText('Teinte du jeu monochrome')).toBeHidden();
    await jeu(page, 'mono').click();
    await expect(rangeeTeintes(page)).toBeVisible();
    await expect(P.pageOuverte(page).getByText('Teinte du jeu monochrome')).toBeVisible();
    expect(await rangeeTeintes(page).locator('.settings-hue').evaluateAll((l) => l.map((e) => (e as HTMLElement).dataset.hue))).toEqual([...TEINTES.map(String), '-1']);   // douze teintes puis le gris
    await jeu(page, 'pale').click();
    await expect(rangeeTeintes(page)).toBeHidden();
  });

  test('monochrome : teinte 145 (vert) au départ, cochée ; l\'aperçu du jeu suit la teinte choisie @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatChapitres() });
    await P.ouvrirReglages(page, 'Affichage');
    await jeu(page, 'mono').click();
    await expect(teinte(page, 145)).toHaveAttribute('aria-checked', 'true');
    await expect(rangeeTeintes(page).locator('[aria-checked=true]')).toHaveCount(1);
    expect((await P.apparenceEnregistree(page)).monoHue).toBe(145);
    const apercu = async () => (await jeu(page, 'mono').locator('.settings-scheme-dots span').evaluateAll((l) => l.map((e) => (e as HTMLElement).style.background))).map(P.enHex);
    const vert = await apercu();
    await teinte(page, 265).click();
    await expect(teinte(page, 265)).toHaveAttribute('aria-checked', 'true');
    await expect(teinte(page, 145)).toHaveAttribute('aria-checked', 'false');
    const bleu = await apercu();
    expect(bleu).not.toEqual(vert);
    await expect.poll(() => P.couleursEnregistrees(page)).toEqual(bleu);   // l'aperçu = ce qu'ont reçu les chapitres
    expect((await P.apparenceEnregistree(page)).monoHue).toBe(265);
  });

  for (const h of TEINTES) {
    test(`monochrome, teinte ${h}° : six nuances distinctes de cette teinte (mesure OKLCH indépendante de l'appli) et de clarté étagée`, async ({ page, ouvrirAppli }) => {
      await ouvrirAppli({ etat: P.etatChapitres(6) });
      await P.ouvrirReglages(page, 'Affichage');
      await jeu(page, 'mono').click();
      await teinte(page, h).click();
      await expect.poll(async () => (await P.apparenceEnregistree(page)).monoHue).toBe(h);
      await expect.poll(async () => new Set(await P.couleursEnregistrees(page)).size).toBe(6);
      const couleurs = await P.couleursEnregistrees(page);
      couleurs.forEach((c, i) => {
        const k = P.hexVersOklch(c);
        expect(P.ecartTeinte(k.h, h), `teinte de ${c}`).toBeLessThanOrEqual(6);
        expect(Math.abs(k.L - CLARTES[i]), `clarté de ${c}`).toBeLessThanOrEqual(0.02);
        expect(k.C, `couleur de ${c}`).toBeGreaterThan(0.008);   // pas un gris (le gris pur a 0)
      });
    });
  }

  test('monochrome « Gris » : six gris de clartés différentes, aucune teinte', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatChapitres(6) });
    await P.ouvrirReglages(page, 'Affichage');
    await jeu(page, 'mono').click();
    await teinte(page, -1).click();
    await expect.poll(async () => (await P.apparenceEnregistree(page)).monoHue).toBe(-1);
    await expect.poll(async () => new Set(await P.couleursEnregistrees(page)).size).toBe(6);
    for (const c of await P.couleursEnregistrees(page)) {
      const n = parseInt(c.slice(1), 16);
      const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      expect(Math.max(r, g, b) - Math.min(r, g, b), c).toBeLessThanOrEqual(2);
    }
  });

  test('les teintes proposées ont chacune un nom (« Teinte 25° »…) et celle du gris s\'appelle « Gris »', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatChapitres() });
    await P.ouvrirReglages(page, 'Affichage');
    await jeu(page, 'mono').click();
    const noms = await rangeeTeintes(page).locator('.settings-hue').evaluateAll((l) => l.map((e) => e.getAttribute('aria-label')));
    expect(noms).toEqual([...TEINTES.map((h) => `Teinte ${h}°`), 'Gris']);
  });

  test('quitter le monochrome puis y revenir retrouve la dernière teinte choisie', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatChapitres() });
    await P.ouvrirReglages(page, 'Affichage');
    await jeu(page, 'mono').click();
    await teinte(page, 325).click();
    await jeu(page, 'pale').click();
    await expect.poll(() => P.couleursEnregistrees(page)).toEqual(JEUX.pale.couleurs);
    await jeu(page, 'mono').click();
    await expect(teinte(page, 325)).toHaveAttribute('aria-checked', 'true');
    expect((await P.apparenceEnregistree(page)).monoHue).toBe(325);
  });

  test('le jeu choisi se retrouve après rechargement (état + panneau) et les chapitres gardent leurs couleurs @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatChapitres(6) });
    await P.ouvrirReglages(page, 'Affichage');
    await jeu(page, 'mono').click();
    await teinte(page, 55).click();
    await expect.poll(async () => (await P.apparenceEnregistree(page)).monoHue).toBe(55);
    const couleurs = await P.couleursEnregistrees(page);
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    expect(await P.couleursEnregistrees(page)).toEqual(couleurs);
    expect(await couleursColonne(page)).toEqual(couleurs);
    await P.ouvrirReglages(page, 'Affichage');
    await expect(jeu(page, 'mono')).toHaveAttribute('aria-checked', 'true');
    await expect(teinte(page, 55)).toHaveAttribute('aria-checked', 'true');
  });

  test('le choix de couleurs est un réglage du COMPTE : il met l\'état à jour (date de modification) et se range dans les réglages synchronisés', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatChapitres(3) });
    const avant = await P.dateEtat(page);
    await P.ouvrirReglages(page, 'Affichage');
    await jeu(page, 'sobre').click();
    await expect.poll(() => P.dateEtat(page)).toBeGreaterThanOrEqual(avant);
    const e = await P.lireEtat(page);
    expect(e.settings.appearance.colorScheme).toBe('sobre');
    expect(Object.keys(e.settings)).not.toContain('theme');
  });

  test('un chapitre créé APRÈS le choix prend la couleur suivante du jeu actif (et non plus du jeu d\'origine) @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatChapitres(2) });
    await P.ouvrirReglages(page, 'Affichage');
    await jeu(page, 'pale').click();
    await expect.poll(() => P.couleursEnregistrees(page)).toEqual(JEUX.pale.couleurs.slice(0, 2));
    await P.fermerReglages(page);
    if (P.auTelephone(page)) {
      await page.getByTitle('Ajouter un grand chapitre').click();
      const saisie = page.getByRole('dialog').getByRole('textbox');
      await saisie.fill('Nouveau');
      await saisie.press('Enter');
    } else {
      const champ = page.getByPlaceholder('Nouveau chapitre…');
      await champ.fill('Nouveau');
      await champ.press('Enter');
    }
    await expect.poll(() => P.couleursEnregistrees(page)).toEqual(JEUX.pale.couleurs.slice(0, 3));
  });

  test('avec deux espaces, le choix recolore les chapitres de TOUS les espaces', async ({ page, ouvrirAppli }) => {
    const etat: any = P.etatChapitres(2);
    etat.instruments.push({ id: 'esp-1', name: 'Guitare', categories: [{ id: 'ch-g0', name: 'Accords', color: '#00e676', folders: [], exercises: [] }, { id: 'ch-g1', name: 'Solos', color: '#a259ff', folders: [], exercises: [] }] });
    await ouvrirAppli({ etat });
    await P.ouvrirReglages(page, 'Affichage');
    await jeu(page, 'sobre').click();
    await expect.poll(async () => (await P.lireEtat(page)).instruments.map((i: any) => i.categories.map((c: any) => c.color))).toEqual([JEUX.sobre.couleurs.slice(0, 2), JEUX.sobre.couleurs.slice(0, 2)]);
  });
});
