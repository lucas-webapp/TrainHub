// MODULE « parametres » — PARAMÈTRES AU TÉLÉPHONE (≤ 700 px) : le panneau prend tout l'écran, la colonne d'onglets devient une rangée qu'on fait défiler du doigt (sept onglets, trop larges pour l'écran),
// chaque page tient dans la largeur, les commandes se touchent. Les polices de la CI sont plus étroites que celles d'un vrai téléphone : on SIMULE des polices plus larges (espacement des lettres) pour que
// les mesures de mise en page ne dépendent pas de la machine. Les cibles de base (3 premiers onglets, choix à segments) sont aussi éprouvées dans `mobile/panneaux.spec.ts`.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import * as P from './aide-parametres';
import { commandesDehors, dansLEcran, sansDefilementHorizontal, taille } from '../mobile/aide-mobile';

/** Polices plus larges que celles de la VM et de la CI (un iPhone en a de plus larges) : +8 % d'espacement des lettres dans tout le panneau. */
async function policesLarges(page: Page) {
  await page.addStyleTag({ content: '.settings-panel, .settings-panel * { letter-spacing: 0.08em !important; }' });
}
async function ouvrirTelephone(page: Page, ouvrirAppli: (o?: any) => Promise<Page>, large = true) {
  await ouvrirAppli({ accueil: 'jamais', etat: P.etatChapitres(3) });
  expect(P.auTelephone(page), 'ce test vaut pour un téléphone (≤ 700 px)').toBe(true);
  if (large) await policesLarges(page);
  await P.ouvrirReglages(page);
}
const barre = (page: Page) => P.panneau(page).locator('.settings-tabs');

test.describe('Paramètres au téléphone @parametres @mobile', () => {
  test('le panneau couvre l\'écran ; les sept onglets sont sur UNE rangée qui défile, pas coupée ni sur plusieurs lignes @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirTelephone(page, ouvrirAppli);
    const b = (await P.panneau(page).boundingBox())!;
    const ecran = page.viewportSize()!;
    expect(Math.round(b.x)).toBe(0);
    expect(Math.round(b.y)).toBe(0);
    expect(Math.round(b.width)).toBe(ecran.width);
    const rangee = await barre(page).evaluate((e) => ({ defile: e.scrollWidth > e.clientWidth + 1, overflow: getComputedStyle(e).overflowX, direction: getComputedStyle(e).flexDirection }));
    expect(rangee.direction).toBe('row');
    expect(rangee.defile, 'sept onglets ne tiennent pas dans la largeur d\'un téléphone : la rangée doit défiler').toBe(true);
    expect(['auto', 'scroll']).toContain(rangee.overflow);
    const tops = await P.panneau(page).getByRole('tab').evaluateAll((l) => l.map((e) => Math.round(e.getBoundingClientRect().top)));
    expect(new Set(tops).size, 'tous les onglets sont à la même hauteur (une seule rangée)').toBe(1);
    await sansDefilementHorizontal(page, 'la page ne défile pas horizontalement');
  });

  test('chaque onglet se rejoint au doigt (la rangée défile jusqu\'à lui), s\'ouvre, et sa page tient dans l\'écran sans commande coupée @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirTelephone(page, ouvrirAppli);
    for (const n of P.ONGLETS) {
      const o = P.onglet(page, n);
      await o.scrollIntoViewIfNeeded();
      await o.tap();
      await expect(o, n).toHaveAttribute('aria-selected', 'true');
      await expect(P.pageOuverte(page), n).toBeVisible();
      const t = await taille(o);
      expect(t.h, `onglet ${n} : hauteur`).toBeGreaterThanOrEqual(36);
      expect(await commandesDehors(page, P.panneau(page)), `commandes hors de l'écran sous « ${n} »`).toEqual([]);
      await sansDefilementHorizontal(page, `page « ${n} »`);
      const corps = await P.pageOuverte(page).evaluate((e) => ({ largeur: e.scrollWidth - e.clientWidth }));
      expect(corps.largeur, `page « ${n} » : défilement horizontal interne`).toBeLessThanOrEqual(1);
    }
  });

  test('le dernier onglet (« Avancé ») est atteignable : la rangée peut défiler jusqu\'à lui et il se voit en entier alors @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirTelephone(page, ouvrirAppli);
    await barre(page).evaluate((e) => { e.scrollLeft = e.scrollWidth; });
    const ecran = page.viewportSize()!;
    const o = P.onglet(page, 'Avancé');
    await expect(o).toBeVisible();
    const b = (await o.boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(ecran.width + 1);
    await o.tap();
    await expect(o).toHaveAttribute('aria-selected', 'true');
    await expect(P.pageOuverte(page).getByText('Chrono libre', { exact: true })).toBeVisible();
  });

  test('toutes les commandes de tous les onglets (choix, interrupteurs, listes, pastilles) font au moins 24 px et tiennent dans la largeur @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirTelephone(page, ouvrirAppli);
    const largeur = page.viewportSize()!.width;
    for (const n of P.ONGLETS) {
      await P.onglet(page, n).scrollIntoViewIfNeeded();
      await P.onglet(page, n).tap();
      const commandes = P.pageOuverte(page).locator('[role=radio], [role=switch], select, .settings-action, .settings-sound-play');
      for (const c of await commandes.all()) {
        if (!(await c.isVisible())) continue;
        const nom = (await c.getAttribute('aria-label')) || (await c.textContent() || '').trim().slice(0, 30) || (await c.evaluate((e) => e.className));
        const t = await taille(c);
        expect.soft(Math.min(t.l, t.h), `${n} › cible « ${nom} »`).toBeGreaterThanOrEqual(24);
        expect.soft(t.x + t.l, `${n} › « ${nom} » dépasse à droite`).toBeLessThanOrEqual(largeur + 1);
        expect.soft(t.x, `${n} › « ${nom} » dépasse à gauche`).toBeGreaterThanOrEqual(-1);
      }
    }
  });

  test('au doigt : thème, halo, verre, couleur du fond, densité et nom des notes répondent comme à la souris @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirTelephone(page, ouvrirAppli);
    await P.onglet(page, 'Affichage').tap();
    await P.choix(page, 'Apparence', 'Clair').tap();
    await expect.poll(() => P.racine(page, 'data-theme')).toBe('light');
    await P.choix(page, 'Style du halo', 'Net').tap();
    await expect.poll(() => P.racine(page, 'data-halo')).toBe('net');
    await P.interrupteur(page, 'Verre dépoli').tap();
    await expect.poll(() => P.racine(page, 'data-glass')).toBe('1');
    await P.pastille(page, 'Couleur du fond', 'Rose').tap();
    await expect.poll(() => P.racine(page, 'data-glass-bg')).toBe('rose');
    await P.choix(page, "Densité de l'interface", 'Compacte').tap();
    await expect(page.locator('html')).toHaveClass(/density-compact/);
    await P.choix(page, 'Nom des notes', 'Do Ré Mi').tap();
    await expect.poll(async () => (await P.prefsEnregistrees(page)).noteNames).toBe('solfege');
    await P.fermerReglages(page);
  });

  test('le panneau reste lisible en thème clair avec l\'effet verre : le titre et les onglets contrastent avec le fond', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: P.etatChapitres(3), reglages: { [P.CLES.theme]: 'light', [P.CLES.verre]: '1' } });
    await P.ouvrirReglages(page);
    const fond = P.luminance(await P.rgbDe(page.locator('body')));
    const titre = P.luminance(await P.rgbDe(P.panneau(page).locator('.backups-title').first(), 'color'));
    expect(Math.abs(titre - fond)).toBeGreaterThan(0.2);
    const actif = P.luminance(await P.rgbDe(P.onglet(page, 'Affichage'), 'color'));
    expect(Math.abs(actif - fond)).toBeGreaterThan(0.05);
  });

  test('le bouton « Fermer » reste atteignable en haut à droite, même sur la page la plus longue (Données) @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirTelephone(page, ouvrirAppli);
    await P.onglet(page, 'Données').scrollIntoViewIfNeeded();
    await P.onglet(page, 'Données').tap();
    const fermer = P.boutonFermer(page);
    await expect(fermer).toBeVisible();
    await dansLEcran(page, fermer, 'bouton Fermer');
    await fermer.tap();
    await expect(P.panneau(page)).toBeHidden();
  });
});
