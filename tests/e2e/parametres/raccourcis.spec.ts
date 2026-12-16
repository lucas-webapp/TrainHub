// MODULE « parametres » — « RACCOURCIS ET ASTUCES » (l'ampoule de Paramètres) : le contenu de l'aide, ses touches selon la machine (Ctrl ou ⌘), le va-et-vient avec Paramètres, et surtout
// que les raccourcis ANNONCÉS fonctionnent vraiment (annuler / rétablir, volet, nouveau sous-dossier, Échap). Les raccourcis propres à un autre outil (Espace du métronome, flèches du tempo,
// clic droit, glisser-déposer) sont éprouvés dans le module de cet outil.
import { test, expect } from '../support/fixtures';
import * as P from './aide-parametres';
import { ajouterExercice, arbre, ouvrirChapitre, titresVue } from '../bibliotheque/aide-bibliotheque';

const panneauAide = (page: import('@playwright/test').Page) => page.locator('.gs-keys-panel');
const groupes = (page: import('@playwright/test').Page) => panneauAide(page).locator('.keys-group');
const retour = (page: import('@playwright/test').Page) => panneauAide(page).getByRole('button', { name: 'Retour aux paramètres' });
async function ouvrirAide(page: import('@playwright/test').Page) {
  await P.ouvrirReglages(page);
  await P.ampoule(page).click();
  await expect(panneauAide(page)).toBeVisible();
}
/** Les lignes d'un groupe : { touches (texte brut des touches, « ou » et « + » compris), description }. */
const lignesDuGroupe = (page: import('@playwright/test').Page, titre: string) => groupes(page).filter({ has: page.locator('.keys-group-title', { hasText: titre }) }).locator('.keys-row')
  .evaluateAll((l) => l.map((r) => ({ touches: Array.from(r.querySelectorAll('.keys-keys > *')).map((e) => e.textContent!.trim()), description: r.querySelector('.keys-desc')!.textContent!.trim() })));

test.describe('Paramètres : raccourcis et astuces @parametres', () => {
  test('l\'ampoule ouvre « Raccourcis et astuces » à la place du panneau ; trois groupes, des touches et une explication pour chaque ligne @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await ouvrirAide(page);
    await expect(P.panneau(page)).toHaveCount(0);   // l'aide remplace Paramètres, elle ne s'empile pas
    await expect(panneauAide(page).locator('.backups-title')).toHaveText('Raccourcis et astuces');
    expect(await groupes(page).locator('.keys-group-title').allTextContents()).toEqual(['Clavier', 'Souris et doigts', 'Calendrier']);
    for (const [titre, n] of [['Clavier', 9], ['Souris et doigts', 6], ['Calendrier', 3]] as const) {
      const lignes = await lignesDuGroupe(page, titre);
      expect(lignes, titre).toHaveLength(n);
      for (const l of lignes) {
        expect(l.touches.length, `touches de « ${l.description.slice(0, 30)} »`).toBeGreaterThan(0);
        expect(l.description.length).toBeGreaterThan(5);
      }
    }
  });

  test('le groupe « Clavier » annonce les touches attendues (une par ligne, dans l\'ordre)', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await ouvrirAide(page);
    const mod = await page.evaluate(() => (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '') ? '⌘' : 'Ctrl'));
    const clavier = (await lignesDuGroupe(page, 'Clavier')).map((l) => l.touches.join(' '));
    expect(clavier).toEqual([
      '↑ ou → ou ↓ ou ←',
      'Espace',
      `${mod} + Z`,
      `${mod} + Y ou ${mod} + Maj + Z`,
      `${mod} + B`,
      `${mod} + Maj + N`,
      `${mod} + V`,
      'Échap',
      '← ou →',
    ]);
    const descriptions = (await lignesDuGroupe(page, 'Clavier')).map((l) => l.description);
    expect(descriptions[2]).toMatch(/^Annuler la dernière modification/);
    expect(descriptions[3]).toBe('Rétablir.');
    expect(descriptions[4]).toBe('Masquer / afficher la barre latérale.');
    expect(descriptions[5]).toBe('Nouveau sous-dossier dans le dossier ouvert.');
    expect(descriptions[7]).toBe('Fermer la fenêtre, le menu ou la recherche.');
  });

  test('sur un Mac (ou iPhone / iPad), les touches annoncées sont « ⌘ » au lieu de « Ctrl »', async ({ page, ouvrirAppli }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'platform', { get: () => 'MacIntel', configurable: true }));
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await ouvrirAide(page);
    const touches = (await lignesDuGroupe(page, 'Clavier')).map((l) => l.touches.join(' '));
    expect(touches).toContain('⌘ + Z');
    expect(touches).toContain('⌘ + Y ou ⌘ + Maj + Z');
    expect(touches.join(' ')).not.toContain('Ctrl');
  });

  test('sur Windows / Linux, c\'est « Ctrl » partout, jamais « ⌘ »', async ({ page, ouvrirAppli }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'platform', { get: () => 'Win32', configurable: true }));
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await ouvrirAide(page);
    const touches = (await lignesDuGroupe(page, 'Clavier')).map((l) => l.touches.join(' ')).join(' | ');
    expect(touches).toContain('Ctrl + Z');
    expect(touches).not.toContain('⌘');
  });

  test('« ‹ Paramètres » revient au panneau, sur l\'onglet où on l\'avait laissé @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page, 'Sessions');
    await P.ampoule(page).click();
    await expect(panneauAide(page)).toBeVisible();
    await expect(retour(page)).toHaveText('‹ Paramètres');
    await retour(page).click();
    await expect(panneauAide(page)).toHaveCount(0);
    await expect(P.panneau(page)).toBeVisible();
    await expect(P.onglet(page, 'Sessions')).toHaveAttribute('aria-selected', 'true');
  });

  test('Échap et « Fermer » ferment l\'aide pour de bon (Paramètres ne revient pas) ; le clic à côté aussi', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await ouvrirAide(page);
    await page.keyboard.press('Escape');
    await expect(panneauAide(page)).toHaveCount(0);
    await expect(P.panneau(page)).toHaveCount(0);
    await ouvrirAide(page);
    await panneauAide(page).getByRole('button', { name: 'Fermer', exact: true }).click();
    await expect(panneauAide(page)).toHaveCount(0);
    await expect(P.panneau(page)).toHaveCount(0);
    if (!P.auTelephone(page)) {   // au téléphone le panneau couvre tout l'écran : pas de « à côté »
      await ouvrirAide(page);
      await page.mouse.click(5, 5);
      await expect(panneauAide(page)).toHaveCount(0);
      await expect(P.panneau(page)).toHaveCount(0);
    }
  });

  test('l\'aide tient dans l\'écran et défile : la dernière ligne (« Bords de la fenêtre ») se rejoint @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await ouvrirAide(page);
    const boite = (await panneauAide(page).boundingBox())!;
    const ecran = page.viewportSize()!;
    expect(boite.x).toBeGreaterThanOrEqual(0);
    expect(boite.y).toBeGreaterThanOrEqual(0);
    expect(boite.x + boite.width).toBeLessThanOrEqual(ecran.width + 1);
    expect(boite.y + boite.height).toBeLessThanOrEqual(ecran.height + 1);
    const derniere = panneauAide(page).locator('.keys-row').last();
    await derniere.scrollIntoViewIfNeeded();
    await expect(derniere).toBeInViewport();
    await expect(derniere.locator('.keys-keys')).toHaveText('Bords de la fenêtre');
  });
});

test.describe('Paramètres : les raccourcis annoncés fonctionnent @parametres @ordinateur', () => {
  test('Ctrl + Z annule la dernière modification, Ctrl + Y la rétablit, Ctrl + Maj + Z aussi @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche([{ titre: 'Alpha', ferme: true }]) });
    await ajouterExercice(page, 'Bravo');
    await expect.poll(() => titresVue(page)).toEqual(['Alpha', 'Bravo']);
    await page.keyboard.press('Control+z');
    await expect.poll(() => titresVue(page)).toEqual(['Alpha']);
    await page.keyboard.press('Control+y');
    await expect.poll(() => titresVue(page)).toEqual(['Alpha', 'Bravo']);
    await page.keyboard.press('Control+z');
    await expect.poll(() => titresVue(page)).toEqual(['Alpha']);
    await page.keyboard.press('Control+Shift+z');
    await expect.poll(() => titresVue(page)).toEqual(['Alpha', 'Bravo']);
  });

  test('Ctrl + B masque et ré-affiche la barre latérale, et le garde pour cet appareil', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await expect(page.locator('html')).not.toHaveClass(/sidebar-hidden/);
    await page.keyboard.press('Control+b');
    await expect(page.locator('html')).toHaveClass(/sidebar-hidden/);
    expect(await P.memoire(page, 'trainhub.sidebarHidden.v1')).toBe('1');
    await page.keyboard.press('Control+b');
    await expect(page.locator('html')).not.toHaveClass(/sidebar-hidden/);
    expect(await P.memoire(page, 'trainhub.sidebarHidden.v1')).toBe('0');
  });

  test('Ctrl + Maj + N propose un nouveau sous-dossier dans le dossier ouvert (champ + « Créer »), Échap l\'abandonne', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche([{ titre: 'Alpha', ferme: true }]) });
    await ouvrirChapitre(page, 'Technique');
    await page.keyboard.press('Control+Shift+n');
    const menu = page.locator('.ctx-menu').filter({ has: page.locator('.ctx-input') });
    await expect(menu).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
    await expect(page.locator('#folder-container .folder-row')).toHaveCount(0);
    await page.keyboard.press('Control+Shift+n');
    await expect(menu).toBeVisible();
    await menu.locator('.ctx-input').fill('Nouveauté');
    await menu.getByRole('button', { name: 'Créer' }).click();
    await expect.poll(async () => (await arbre(page))[0].chapitres[0].dossiers.map((d) => d.nom)).toEqual(['Nouveauté']);
  });

  test('Échap ferme Paramètres (et le panneau rendu au défilement de la page)', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page);
    await expect(page.locator('html')).toHaveClass(/modal-open/);
    await page.keyboard.press('Escape');
    await expect(P.panneau(page)).toHaveCount(0);
    await expect(page.locator('html')).not.toHaveClass(/modal-open/);
  });
});
