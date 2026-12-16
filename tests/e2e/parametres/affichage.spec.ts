// MODULE « parametres » — AFFICHAGE : taille du texte des dossiers, compteurs des sous-dossiers, densité, disposition de l'écran principal, noms des notes (Do Ré Mi).
// Ces réglages sont dans l'ÉTAT synchronisé (`settings.appearance`, `settings.prefs`) : on vérifie ce qui est affiché, ce qui est enregistré, et le rechargement. Mesures de style calculé, pas de captures.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import * as P from './aide-parametres';
import * as O from '../outils/aide-outils';

const taillePolice = (page: Page) => page.locator('#sidebar-tree .tree-row-d0:not(.tree-row-fixed) .tree-label').first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
const variable = (page: Page, nom: string) => page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), nom);
/** Les compteurs à droite des sous-dossiers de la colonne, { nom du dossier : texte } (les dossiers sans compteur sont absents). */
const compteurs = (page: Page) => page.locator('#sidebar-tree .tree-row').evaluateAll((l) => Object.fromEntries(l.filter((r) => r.querySelector('.tree-count')).map((r) => [r.querySelector('.tree-label')!.textContent, r.querySelector('.tree-count')!.textContent])));

test.describe('Paramètres : taille du texte des dossiers @parametres', () => {
  const ECHELLES: Array<[string, number]> = [['Petite', 0.85], ['Normale', 1], ['Grande', 1.15], ['Très grande', 1.3]];

  test('quatre tailles (Normale au départ) ; chacune règle la variable du texte, la taille réelle des noms de chapitres et l\'état enregistré @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatChapitres(3) });
    await P.ouvrirReglages(page, 'Affichage');
    expect(await P.ligne(page, 'Taille du texte des dossiers').getByRole('radio').allInnerTexts()).toEqual(ECHELLES.map(([n]) => n));
    expect(await P.choisi(page, 'Taille du texte des dossiers')).toBe('Normale');
    expect(await variable(page, '--tree-font-scale')).toBe('1');
    const base = await taillePolice(page);
    const mesures: number[] = [];
    for (const [nom, echelle] of ECHELLES) {
      await P.choix(page, 'Taille du texte des dossiers', nom).click();
      await expect(P.choix(page, 'Taille du texte des dossiers', nom)).toHaveAttribute('aria-checked', 'true');
      await expect.poll(() => variable(page, '--tree-font-scale')).toBe(String(echelle));
      expect((await P.apparenceEnregistree(page)).treeFontScale).toBe(echelle);
      const m = await taillePolice(page);
      mesures.push(m);
      expect(m / base, `taille réelle à ${nom}`).toBeCloseTo(echelle, 1);
    }
    expect([...mesures].sort((a, b) => a - b)).toEqual(mesures);   // strictement croissantes
    expect(new Set(mesures).size).toBe(4);
  });

  test('la taille choisie est gardée après rechargement et reste cochée dans le panneau', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatChapitres(3) });
    await P.ouvrirReglages(page, 'Affichage');
    await P.choix(page, 'Taille du texte des dossiers', 'Très grande').click();
    await expect.poll(async () => (await P.apparenceEnregistree(page)).treeFontScale).toBe(1.3);
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    expect(await variable(page, '--tree-font-scale')).toBe('1.3');
    await P.ouvrirReglages(page, 'Affichage');
    expect(await P.choisi(page, 'Taille du texte des dossiers')).toBe('Très grande');
  });

  test('le panneau reste ouvert et à sa place quand on change la taille (l\'écran est reconstruit derrière)', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatChapitres(3) });
    await P.ouvrirReglages(page, 'Affichage');
    const avant = (await P.panneau(page).boundingBox())!;
    await P.choix(page, 'Taille du texte des dossiers', 'Grande').click();
    await expect(P.panneau(page)).toBeVisible();
    expect(await P.panneau(page).boundingBox()).toEqual(avant);
    await expect(P.onglet(page, 'Affichage')).toHaveAttribute('aria-selected', 'true');
  });
});

test.describe('Paramètres : compteurs des sous-dossiers @parametres @ordinateur', () => {
  test('« Nombre d\'exercices par sous-dossier » : allumé au départ ; le retirer cache les petits nombres, le remettre les rend @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatChapitres(2) });
    await P.ouvrirReglages(page, 'Affichage');
    const sw = P.interrupteur(page, "Nombre d'exercices par sous-dossier");
    expect(await P.estAllume(sw)).toBe(true);
    expect(await compteurs(page)).toEqual({ Rythmes: '2', Vide: '0' });
    await sw.click();
    expect(await P.estAllume(sw)).toBe(false);
    await expect(page.locator('#sidebar-tree .tree-count')).toHaveCount(0);
    expect((await P.apparenceEnregistree(page)).treeCounts).toBe(false);
    // Le nom d'un dossier vide reste grisé même sans compteur.
    await expect(page.locator('#sidebar-tree .tree-row-empty .tree-label')).toHaveText('Vide');
    await sw.click();
    expect(await compteurs(page)).toEqual({ Rythmes: '2', Vide: '0' });
    expect((await P.apparenceEnregistree(page)).treeCounts).toBe(true);
  });

  test('un compteur compte aussi les exercices des sous-dossiers du dossier, et son infobulle le dit', async ({ page, ouvrirAppli }) => {
    const etat: any = P.etatChapitres(1);
    etat.instruments[0].categories[0].folders[0].folders = [{ id: 'do-profond', name: 'Profond', folders: [], exercises: [{ id: 'ex-p1', title: 'P1', notes: '', collapsed: true, updatedAt: 1 }] }];
    await ouvrirAppli({ etat });
    await expect(page.locator('#sidebar-tree .tree-row').filter({ hasText: /^Rythmes/ }).locator('.tree-count')).toHaveText('3');
    await expect(page.locator('#sidebar-tree .tree-row').filter({ hasText: /^Rythmes/ }).locator('.tree-count')).toHaveAttribute('title', '3 exercices (sous-dossiers compris)');
    await expect(page.locator('#sidebar-tree .tree-row').filter({ hasText: /^Vide/ }).locator('.tree-count')).toHaveAttribute('title', 'Aucun exercice');
  });

  test('le réglage des compteurs est gardé après rechargement', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatChapitres(1) });
    await P.ouvrirReglages(page, 'Affichage');
    await P.interrupteur(page, "Nombre d'exercices par sous-dossier").click();
    await expect.poll(async () => (await P.apparenceEnregistree(page)).treeCounts).toBe(false);
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    await expect(page.locator('#sidebar-tree .tree-row').filter({ hasText: /^Rythmes/ })).toBeVisible();
    await expect(page.locator('#sidebar-tree .tree-count')).toHaveCount(0);
    await P.ouvrirReglages(page, 'Affichage');
    expect(await P.estAllume(P.interrupteur(page, "Nombre d'exercices par sous-dossier"))).toBe(false);
  });
});

test.describe('Paramètres : densité @parametres', () => {
  const hauteurLigne = (page: Page) => page.locator('#folder-container .exercise').first().evaluate((e) => e.getBoundingClientRect().height);

  test('trois densités (Confortable au départ) : classe de la page, facteur d\'échelle, et lignes d\'exercice de plus en plus hautes @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche([{ titre: 'Alpha', ferme: true }, { titre: 'Bravo', ferme: true }]) });
    await P.ouvrirReglages(page, 'Affichage');
    expect(await P.ligne(page, "Densité de l'interface").getByRole('radio').allInnerTexts()).toEqual(['Compacte', 'Confortable', 'Spacieuse']);
    expect(await P.choisi(page, "Densité de l'interface")).toBe('Confortable');
    await expect(page.locator('html')).toHaveClass(/density-comfortable/);
    expect(await variable(page, '--density-scale')).toBe('1');
    const hauteurs: Record<string, number> = {};
    for (const [nom, classe, echelle] of [['Compacte', 'compact', '0.65'], ['Confortable', 'comfortable', '1'], ['Spacieuse', 'spacious', '1.5']] as const) {
      await P.choix(page, "Densité de l'interface", nom).click();
      await expect(page.locator('html')).toHaveClass(new RegExp(`density-${classe}`));
      expect(await variable(page, '--density-scale')).toBe(echelle);
      expect((await P.apparenceEnregistree(page)).density).toBe(classe);
      for (const autre of ['compact', 'comfortable', 'spacious'].filter((c) => c !== classe)) await expect(page.locator('html')).not.toHaveClass(new RegExp(`density-${autre}\\b`));
      hauteurs[nom] = await hauteurLigne(page);
    }
    expect(hauteurs.Compacte).toBeLessThan(hauteurs.Confortable);
    expect(hauteurs.Confortable).toBeLessThan(hauteurs.Spacieuse);
  });

  test('la densité est gardée après rechargement', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page, 'Affichage');
    await P.choix(page, "Densité de l'interface", 'Compacte').click();
    await expect.poll(async () => (await P.apparenceEnregistree(page)).density).toBe('compact');
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    await expect(page.locator('html')).toHaveClass(/density-compact/);
    await P.ouvrirReglages(page, 'Affichage');
    expect(await P.choisi(page, "Densité de l'interface")).toBe('Compacte');
  });
});

test.describe('Paramètres : disposition de l\'écran principal @parametres @ordinateur', () => {
  test('« Écran principal » : Verticale au départ (sous-dossiers au-dessus), Horizontale (Finder) les met dans une colonne à gauche @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatChapitres(2) });
    await P.ouvrirReglages(page, 'Affichage');
    expect(await P.ligne(page, 'Écran principal').getByRole('radio').allInnerTexts()).toEqual(['Verticale', 'Horizontale (Finder)']);
    expect(await P.choisi(page, 'Écran principal')).toBe('Verticale');
    const zone = page.locator('#folder-container .folder-browser');
    await expect(zone).toHaveClass(/folder-browser-vertical/);
    const pos = async () => ({ dossiers: (await zone.locator('.folders-group').boundingBox())!, exercices: (await zone.locator('.exercises-group').boundingBox())! });
    let p = await pos();
    expect(p.dossiers.y + p.dossiers.height).toBeLessThanOrEqual(p.exercices.y + 1);   // les sous-dossiers sont AU-DESSUS
    await P.choix(page, 'Écran principal', 'Horizontale (Finder)').click();
    await expect(zone).toHaveClass(/folder-browser-horizontal/);
    p = await pos();
    expect(p.dossiers.x + p.dossiers.width).toBeLessThanOrEqual(p.exercices.x + 1);   // la colonne des sous-dossiers est À GAUCHE
    expect(Math.abs(p.dossiers.y - p.exercices.y)).toBeLessThan(40);
    expect((await P.apparenceEnregistree(page)).mainLayout).toBe('horizontal');
    await P.choix(page, 'Écran principal', 'Verticale').click();
    await expect(zone).toHaveClass(/folder-browser-vertical/);
    expect((await P.apparenceEnregistree(page)).mainLayout).toBe('vertical');
  });

  test('la disposition choisie est gardée après rechargement', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatChapitres(2) });
    await P.ouvrirReglages(page, 'Affichage');
    await P.choix(page, 'Écran principal', 'Horizontale (Finder)').click();
    await expect.poll(async () => (await P.apparenceEnregistree(page)).mainLayout).toBe('horizontal');
    await page.reload();
    await expect(page.locator('#folder-container .folder-browser')).toHaveClass(/folder-browser-horizontal/);
    await P.ouvrirReglages(page, 'Affichage');
    expect(await P.choisi(page, 'Écran principal')).toBe('Horizontale (Finder)');
  });
});

test.describe('Paramètres : nom des notes @parametres', () => {
  test('« Nom des notes » : C D E au départ ; Do Ré Mi change les toniques et les notes de l\'outil Gammes, et se retient @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: P.etatFiche(['Gamme']) });
    await P.ouvrirReglages(page, 'Affichage');
    expect(await P.ligne(page, 'Nom des notes').getByRole('radio').allInnerTexts()).toEqual(['C D E', 'Do Ré Mi']);
    expect(await P.choisi(page, 'Nom des notes')).toBe('C D E');
    await P.choix(page, 'Nom des notes', 'Do Ré Mi').click();
    await expect.poll(async () => (await P.prefsEnregistrees(page)).noteNames).toBe('solfege');
    await P.fermerReglages(page);
    await O.ouvrirOutil(page, 'gammes');
    const noms = await O.choixTonique(O.gammes(page)).locator('option').allInnerTexts();
    expect(noms).toEqual(['Do', 'Do♯ / Ré♭', 'Ré', 'Ré♯ / Mi♭', 'Mi', 'Fa', 'Fa♯ / Sol♭', 'Sol', 'Sol♯ / La♭', 'La', 'La♯ / Si♭', 'Si']);
    await O.regler(page, { tonique: 0, gamme: 'Majeur' });
    await expect(O.gammes(page).locator('.scales-summary').first()).toContainText('Do');
    await expect(O.gammes(page).locator('.scales-summary').first()).toContainText('Ré');
    await expect(O.gammes(page).locator('.scales-summary').first()).not.toContainText(/\bD\b/);
    await page.keyboard.press('Escape');
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    await O.ouvrirOutil(page, 'gammes');
    expect((await O.choixTonique(O.gammes(page)).locator('option').allInnerTexts())[0]).toBe('Do');
  });

  test('revenir à « C D E » rend les noms en lettres', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: P.etatFiche(['Gamme']), });
    await P.ouvrirReglages(page, 'Affichage');
    await P.choix(page, 'Nom des notes', 'Do Ré Mi').click();
    await P.choix(page, 'Nom des notes', 'C D E').click();
    await expect.poll(async () => (await P.prefsEnregistrees(page)).noteNames).toBe('letters');
    await P.fermerReglages(page);
    await O.ouvrirOutil(page, 'gammes');
    expect(await O.choixTonique(O.gammes(page)).locator('option').allInnerTexts()).toEqual(O.NOMS_TONIQUES);
  });
});
