// MODULE « parametres » — APPARENCE : thème (Auto / Sombre / Clair), halos, effet verre et couleur du fond. Réglages propres à l'APPAREIL (localStorage, pas dans l'état synchronisé).
// Les couleurs sont MESURÉES (styles calculés, variables CSS), jamais comparées à une capture.
import { test, expect } from '../support/fixtures';
import * as P from './aide-parametres';

const fond = (page: import('@playwright/test').Page) => P.rgbDe(page.locator('body'));
const theme = (page: import('@playwright/test').Page) => P.racine(page, 'data-theme');
const couleurBarre = (page: import('@playwright/test').Page) => page.evaluate(() => document.querySelector('meta[name="theme-color"]')!.getAttribute('content'));

test.describe('Paramètres : thème @parametres', () => {
  test('« Apparence » propose Auto, Sombre, Clair ; Sombre est le thème d\'une appli neuve @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page, 'Affichage');
    expect(await P.ligne(page, 'Apparence').getByRole('radio').allInnerTexts()).toEqual(['Auto', 'Sombre', 'Clair']);
    expect(await P.choisi(page, 'Apparence')).toBe('Sombre');
    await expect(P.ligne(page, 'Apparence').locator('.settings-field-hint')).toHaveText("Auto suit l'appareil");
    expect(await theme(page)).toBe('dark');
    expect(await P.memoire(page, P.CLES.theme)).toBeNull();   // rien n'est écrit tant qu'on ne choisit pas
  });

  test('Clair puis Sombre : la page change aussitôt (attribut, couleur de fond, barre du navigateur) et le choix est enregistré @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page, 'Affichage');
    const sombre = P.luminance(await fond(page));
    expect(await couleurBarre(page)).toBe('#0a0a0a');
    await P.choix(page, 'Apparence', 'Clair').click();
    await expect.poll(() => theme(page)).toBe('light');
    expect(await P.memoire(page, P.CLES.theme)).toBe('light');
    expect(P.luminance(await fond(page))).toBeGreaterThan(sombre + 0.4);
    expect(await couleurBarre(page)).toBe('#f1f4f1');
    await expect(P.choix(page, 'Apparence', 'Clair')).toHaveAttribute('aria-checked', 'true');
    await expect(P.choix(page, 'Apparence', 'Sombre')).toHaveAttribute('aria-checked', 'false');
    await P.choix(page, 'Apparence', 'Sombre').click();
    await expect.poll(() => theme(page)).toBe('dark');
    expect(await P.memoire(page, P.CLES.theme)).toBe('dark');
    expect(P.luminance(await fond(page))).toBeCloseTo(sombre, 3);
    expect(await couleurBarre(page)).toBe('#0a0a0a');
  });

  test('le texte reste lisible dans les deux thèmes : contraste du titre d\'une fiche sur son fond d\'au moins 4,5:1 @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche([{ titre: 'Alpha', ferme: true }]) });
    const contraste = async () => {
      const r = await page.locator('.exercise-title').first().evaluate((el) => {
        const lire = (c: string) => (/(\d+)[ ,]+(\d+)[ ,]+(\d+)/.exec(c) || []).slice(1, 4).map(Number);
        let fondEl: Element | null = el, fond = [0, 0, 0, 0];
        while (fondEl) { const m = /rgba?\((\d+)[ ,]+(\d+)[ ,]+(\d+)(?:[ ,/]+([\d.]+))?/.exec(getComputedStyle(fondEl).backgroundColor); if (m && (m[4] === undefined || Number(m[4]) > 0.9)) { fond = [Number(m[1]), Number(m[2]), Number(m[3]), 1]; break; } fondEl = fondEl.parentElement; }
        return { texte: lire(getComputedStyle(el).color), fond: fond.slice(0, 3) };
      });
      const L = (c: number[]) => P.luminance(c as [number, number, number]);
      const [a, b] = [L(r.texte), L(r.fond)].sort((x, y) => y - x);
      return (a + 0.05) / (b + 0.05);
    };
    expect(await contraste()).toBeGreaterThanOrEqual(4.5);
    await P.ouvrirReglages(page, 'Affichage');
    await P.choix(page, 'Apparence', 'Clair').click();
    await expect.poll(() => theme(page)).toBe('light');
    expect(await contraste()).toBeGreaterThanOrEqual(4.5);
  });

  test('le thème choisi survit au rechargement et est déjà appliqué AVANT le script de l\'appli (pas d\'éclair du mauvais thème) @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page, 'Affichage');
    await P.choix(page, 'Apparence', 'Clair').click();
    await expect.poll(() => theme(page)).toBe('light');
    // On coupe script.js : seul le petit script de index.html peut avoir posé l'attribut.
    await page.route('**/script.js', (r) => r.abort('blockedbyclient'));
    await page.reload();
    await expect.poll(() => theme(page)).toBe('light');
    expect(await couleurBarre(page)).toBe('#f1f4f1');
    await page.unroute('**/script.js');
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    await P.ouvrirReglages(page, 'Affichage');
    expect(await P.choisi(page, 'Apparence')).toBe('Clair');
  });

  test('« Auto » suit le réglage de l\'appareil, y compris quand il change pendant qu\'on regarde @critique', async ({ page, ouvrirAppli }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page, 'Affichage');
    expect(await theme(page)).toBe('dark');   // sombre d'office : « Auto » n'est pas le départ
    await P.choix(page, 'Apparence', 'Auto').click();
    await expect.poll(() => theme(page)).toBe('light');
    expect(await P.memoire(page, P.CLES.theme)).toBe('auto');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect.poll(() => theme(page)).toBe('dark');
    expect(await couleurBarre(page)).toBe('#0a0a0a');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect.poll(() => theme(page)).toBe('light');
    // Un thème fixe, lui, ne bouge plus quand l'appareil change.
    await P.choix(page, 'Apparence', 'Sombre').click();
    await expect.poll(() => theme(page)).toBe('dark');
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.emulateMedia({ colorScheme: 'light' });
    expect(await theme(page)).toBe('dark');
  });

  test('« Auto » enregistré : au rechargement, l\'appareil clair donne un thème clair, sans script de l\'appli', async ({ page, ouvrirAppli }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']), reglages: { [P.CLES.theme]: 'auto' } });
    expect(await theme(page)).toBe('light');
    await P.ouvrirReglages(page, 'Affichage');
    expect(await P.choisi(page, 'Apparence')).toBe('Auto');
  });

  test('une valeur de thème inconnue en mémoire retombe sur Sombre, sans erreur', async ({ page, ouvrirAppli }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']), reglages: { [P.CLES.theme]: 'violet-fluo' } });
    expect(await theme(page)).toBe('dark');
    await P.ouvrirReglages(page, 'Affichage');
    expect(await P.choisi(page, 'Apparence')).toBe('Sombre');
    expect(erreurs).toEqual([]);
  });

  test('le thème est propre à l\'appareil : le choisir ne touche ni à l\'état synchronisé ni à sa date @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page, 'Affichage');
    const avant = await page.evaluate(() => localStorage.getItem('trainhub.v1'));
    for (const v of ['Clair', 'Auto', 'Sombre']) await P.choix(page, 'Apparence', v).click();
    await P.choix(page, 'Style du halo', 'Net').click();
    await P.interrupteur(page, 'Verre dépoli').click();
    await P.pastille(page, 'Couleur du fond', 'Bleu').click();
    await expect.poll(() => P.racine(page, 'data-glass-bg')).toBe('blue');
    expect(await page.evaluate(() => localStorage.getItem('trainhub.v1'))).toBe(avant);
  });
});

test.describe('Paramètres : halos @parametres', () => {
  const variables = (page: import('@playwright/test').Page) => page.evaluate(() => { const s = getComputedStyle(document.documentElement); return { largeur: s.getPropertyValue('--g-gw').trim(), intensite: s.getPropertyValue('--g-gp').trim(), interieur: s.getPropertyValue('--g-a3').trim() }; });

  test('« Style du halo » : Diffus (départ), Net, Aucun ; chacun règle la largeur et l\'intensité de la lueur @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page, 'Affichage');
    expect(await P.ligne(page, 'Style du halo').getByRole('radio').allInnerTexts()).toEqual(['Diffus', 'Net', 'Aucun']);
    expect(await P.choisi(page, 'Style du halo')).toBe('Diffus');
    expect(await P.racine(page, 'data-halo')).toBe('diffuse');
    expect(await variables(page)).toEqual({ largeur: '13px', intensite: '40%', interieur: '22%' });
    await P.choix(page, 'Style du halo', 'Net').click();
    await expect.poll(() => P.racine(page, 'data-halo')).toBe('net');
    expect(await variables(page)).toEqual({ largeur: '7px', intensite: '58%', interieur: '30%' });   // plus court, plus intense
    expect(await P.memoire(page, P.CLES.halo)).toBe('net');
    await P.choix(page, 'Style du halo', 'Aucun').click();
    await expect.poll(() => P.racine(page, 'data-halo')).toBe('off');
    expect(await variables(page)).toMatchObject({ intensite: '0%', interieur: '0%' });
    expect(await P.memoire(page, P.CLES.halo)).toBe('off');
    await P.choix(page, 'Style du halo', 'Diffus').click();
    await expect.poll(() => P.racine(page, 'data-halo')).toBe('diffuse');
    expect(await variables(page)).toEqual({ largeur: '13px', intensite: '40%', interieur: '22%' });
  });

  test('le halo choisi est gardé au rechargement, posé avant le script de l\'appli, et visible sur l\'exercice ouvert (lueur à gauche) @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']), reglages: { [P.CLES.halo]: 'off' } });
    expect(await P.racine(page, 'data-halo')).toBe('off');
    const ouvert = page.locator('.exercise:not(.collapsed)').first();
    const lueur = (l: import('@playwright/test').Locator) => l.evaluate((el) => getComputedStyle(el, '::before').backgroundImage !== 'none' ? getComputedStyle(el).getPropertyValue('--g-c0').trim() : 'aucune');
    await expect(ouvert).toBeVisible();
    // Sans halo, la couleur au contact du liseré est transparente (0 % de la couleur du chapitre).
    expect(await lueur(ouvert)).toMatch(/0%|transparent/);
    await P.ouvrirReglages(page, 'Affichage');
    await P.choix(page, 'Style du halo', 'Net').click();
    await P.fermerReglages(page);
    const net = await lueur(ouvert);
    expect(net).not.toMatch(/ 0%/);
    await page.route('**/script.js', (r) => r.abort('blockedbyclient'));
    await page.reload();
    await expect.poll(() => P.racine(page, 'data-halo')).toBe('net');
  });

  test('un halo inconnu en mémoire retombe sur Diffus', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']), reglages: { [P.CLES.halo]: 'laser' } });
    await P.ouvrirReglages(page, 'Affichage');
    expect(await P.choisi(page, 'Style du halo')).toBe('Diffus');
  });
});

test.describe('Paramètres : effet verre @parametres', () => {
  const verre = (page: import('@playwright/test').Page) => page.evaluate(() => ({
    attribut: document.documentElement.getAttribute('data-glass'),
    fond: document.documentElement.getAttribute('data-glass-bg'),
    flou: getComputedStyle(document.querySelector('.top-bar')!).backdropFilter || getComputedStyle(document.querySelector('.top-bar')!).getPropertyValue('-webkit-backdrop-filter') || 'none',
    imageDuCorps: getComputedStyle(document.body).backgroundImage,
  }));

  test('« Verre dépoli » : éteint au départ ; l\'allumer pose le flou et le fond dégradé, l\'éteindre les retire @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page, 'Affichage');
    const sw = P.interrupteur(page, 'Verre dépoli');
    expect(await P.estAllume(sw)).toBe(false);
    const eteint = await verre(page);
    expect(eteint.attribut).toBeNull();
    expect(eteint.flou).toBe('none');
    expect(eteint.imageDuCorps).toBe('none');
    await sw.click();
    await expect.poll(async () => (await verre(page)).attribut).toBe('1');
    const allume = await verre(page);
    expect(allume.flou).toMatch(/blur\(/);
    expect(allume.imageDuCorps).toMatch(/gradient/);
    expect(await P.memoire(page, P.CLES.verre)).toBe('1');
    expect(await P.estAllume(sw)).toBe(true);
    await sw.click();
    await expect.poll(async () => (await verre(page)).attribut).toBeNull();
    expect((await verre(page)).flou).toBe('none');
    expect(await P.memoire(page, P.CLES.verre)).toBe('0');
  });

  test('« Couleur du fond » : sept pastilles (Aurore au départ), une seule cochée, la couleur est posée sur la page et gardée @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page, 'Affichage');
    const noms = ['Aurore', 'Bleu', 'Vert', 'Violet', 'Rose', 'Ambre', 'Gris'];
    const valeurs = ['aurora', 'blue', 'green', 'violet', 'rose', 'amber', 'grey'];
    expect(await P.ligne(page, 'Couleur du fond').getByRole('radio').evaluateAll((l) => l.map((e) => e.getAttribute('aria-label')))).toEqual(noms);
    await expect(P.pastille(page, 'Couleur du fond', 'Aurore')).toHaveAttribute('aria-checked', 'true');
    expect(await P.racine(page, 'data-glass-bg')).toBe('aurora');
    await P.interrupteur(page, 'Verre dépoli').click();
    const teintes = new Set<string>();
    for (let i = 1; i < noms.length; i++) {
      await P.pastille(page, 'Couleur du fond', noms[i]).click();
      await expect.poll(() => P.racine(page, 'data-glass-bg')).toBe(valeurs[i]);
      expect(await P.memoire(page, P.CLES.fondVerre)).toBe(valeurs[i]);
      await expect(P.ligne(page, 'Couleur du fond').locator('[aria-checked=true]')).toHaveCount(1);
      await expect(P.pastille(page, 'Couleur du fond', noms[i])).toHaveAttribute('aria-checked', 'true');
      teintes.add(await page.evaluate(() => getComputedStyle(document.body).backgroundImage));
    }
    expect(teintes.size).toBe(6);   // six fonds différents
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    expect(await P.racine(page, 'data-glass-bg')).toBe('grey');
    expect(await P.racine(page, 'data-glass')).toBe('1');
    await P.ouvrirReglages(page, 'Affichage');
    await expect(P.pastille(page, 'Couleur du fond', 'Gris')).toHaveAttribute('aria-checked', 'true');
  });

  test('la couleur du fond est retenue même verre éteint, mais sans effet visible (« Sans effet si le verre est désactivé »)', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page, 'Affichage');
    await expect(P.ligne(page, 'Couleur du fond').locator('.settings-field-hint')).toHaveText('Sans effet si le verre est désactivé');
    const avant = await page.evaluate(() => getComputedStyle(document.body).backgroundImage);
    await P.pastille(page, 'Couleur du fond', 'Violet').click();
    await expect.poll(() => P.racine(page, 'data-glass-bg')).toBe('violet');
    expect(await P.racine(page, 'data-glass')).toBeNull();
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundImage)).toBe(avant);
    await P.interrupteur(page, 'Verre dépoli').click();
    await expect.poll(() => P.racine(page, 'data-glass')).toBe('1');
    expect(await P.racine(page, 'data-glass-bg')).toBe('violet');
  });

  test('le verre fonctionne avec chaque thème et le panneau Paramètres reste lisible (contraste du titre ≥ 4,5:1) @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']), reglages: { [P.CLES.verre]: '1', [P.CLES.theme]: 'light' } });
    await P.ouvrirReglages(page, 'Affichage');
    for (const t of ['Clair', 'Sombre']) {
      await P.choix(page, 'Apparence', t).click();
      await expect.poll(() => theme(page)).toBe(t === 'Clair' ? 'light' : 'dark');
      const c = await P.panneau(page).locator('.settings-card-title').first().evaluate((el) => {
        const lire = (s: string) => (/(\d+)[ ,]+(\d+)[ ,]+(\d+)/.exec(s) || []).slice(1, 4).map(Number);
        return { texte: lire(getComputedStyle(el).color) };
      });
      const lumTexte = P.luminance(c.texte as [number, number, number]);
      const lumFond = P.luminance(await P.rgbDe(page.locator('body')));
      expect(Math.abs(lumTexte - lumFond), `texte contre fond, thème ${t}`).toBeGreaterThan(0.1);
      expect(await P.racine(page, 'data-glass')).toBe('1');
    }
  });

  test('un fond de verre inconnu en mémoire retombe sur Aurore', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']), reglages: { [P.CLES.fondVerre]: 'turquoise', [P.CLES.verre]: '1' } });
    expect(await P.racine(page, 'data-glass-bg')).toBe('aurora');
    await P.ouvrirReglages(page, 'Affichage');
    await expect(P.pastille(page, 'Couleur du fond', 'Aurore')).toHaveAttribute('aria-checked', 'true');
  });
});
