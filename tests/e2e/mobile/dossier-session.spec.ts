// MODULE « mobile » — PAGE D'UN DOSSIER et LISTE DES SESSIONS au téléphone (v301). Les sous-dossiers tiennent sur UNE ligne de pastilles qu'on fait glisser (nom + nombre, « ＋ » au bout),
// le tri et les filtres sont derrière « Trier et filtrer » (allumé, avec leur nombre, quand ils changent la liste), « ＋ Note » est sur la ligne du titre : les exercices se voient sans défiler.
// Dans la liste des sessions, « Lancer » fait 44 px au bout de la ligne ; liens, archivage et suppression sont dans « ⋯ ».
// Déplacer un sous-dossier au doigt : appui long (le menu s'ouvre) puis glisser sans lever le doigt ; un simple balayage fait défiler la ligne.
import type { Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import { arbre, attendreTitres, confirmer, etatBibliotheque, ouvrirChapitre, sousDossier, sousDossiers, titreOuvert } from '../bibliotheque/aide-bibliotheque';
import { etatSession, ligneSession, ongletListe, ouvrirSessions, sessionEnregistree } from '../session/aide-session';
import { boutonHaut, doigt, hauteurEcran, ligneDepart, menuContextuel, ouvrirTel, sansDefilementHorizontal, taille, tailles, toucher } from './aide-mobile';

const SANS_DOIGT = 'ENV-MO-02 : le WebKit de Playwright n\'a aucun geste tactile réel ; à vérifier sur iPhone.';
const SIX = ['Main gauche', 'Slap', 'Rythme', 'Accords', 'Lecture', 'Improvisation libre'];
const technique = (dossiers = SIX.slice(0, 3)) => etatBibliotheque([{ nom: 'Basse', chapitres: [
  { nom: 'Technique', exercices: [{ titre: 'Gamme majeure', favori: true }, 'Arpèges', 'Chromatismes', 'Saut de cordes'], dossiers: dossiers.map((nom, i) => ({ nom, exercices: i === 0 ? ['a', 'b'] : [] })) },
  { nom: 'Improvisation', exercices: ['Blues'] },
] }]);
const rangee = (page: Page) => page.locator('.folders-strip');
const bascule = (page: Page) => page.getByRole('button', { name: /^Trier et filtrer/ });
const ajout = (page: Page) => page.getByRole('button', { name: 'Ajouter un sous-dossier' });
const dossiersEnregistres = async (page: Page) => (await arbre(page))[0].chapitres[0].dossiers.map((d) => d.nom);

test.describe('Page d\'un dossier au téléphone @mobile', () => {
  test('avec trois sous-dossiers, les quatre exercices se voient sans défiler ; tout tient dans la largeur @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirTel(ouvrirAppli, technique());
    await ouvrirChapitre(page, 'Technique');
    const h = await hauteurEcran(page);
    for (const t of ['Gamme majeure', 'Arpèges', 'Chromatismes', 'Saut de cordes']) {
      const b = (await ligneDepart(page, t).boundingBox())!;
      expect(b.y + b.height, `« ${t} » est visible sans défiler`).toBeLessThanOrEqual(h);
    }
    // Les sous-dossiers : une seule ligne, 44 px de haut, nom et nombre d'exercices, sans crayon.
    const boites = await page.locator('.folder-row').evaluateAll((l) => l.map((e) => { const b = e.getBoundingClientRect(); return { y: Math.round(b.y), h: Math.round(b.height) }; }));
    expect(new Set(boites.map((b) => b.y)).size, 'une seule ligne').toBe(1);
    for (const b of boites) expect(b.h).toBeGreaterThanOrEqual(44);
    await expect(sousDossier(page, 'Main gauche').locator('.folder-row-count')).toHaveText('2');
    await expect(sousDossier(page, 'Main gauche').getByRole('button', { name: 'Renommer ce dossier' })).toBeHidden();
    for (const b of [ajout(page), bascule(page)]) { const t = await taille(b); expect(Math.min(t.l, t.h), 'cible tactile').toBeGreaterThanOrEqual(44); }
    await sansDefilementHorizontal(page);
    // Toucher une pastille ouvre le dossier.
    await toucher(sousDossier(page, 'Slap'));
    await expect(titreOuvert(page)).toHaveText('Slap');
  });

  test('« Trier et filtrer » déplie les réglages, s\'allume avec leur nombre quand la liste est filtrée, et le reste une fois replié @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirTel(ouvrirAppli, technique());
    await ouvrirChapitre(page, 'Technique');
    const tri = page.getByRole('combobox', { name: 'Tri' });
    await expect(tri).toBeHidden();
    await expect(bascule(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(bascule(page)).not.toHaveClass(/ex-view-toggle-on/);
    await bascule(page).tap();
    await expect(bascule(page)).toHaveAttribute('aria-expanded', 'true');
    await page.getByRole('button', { name: /★ Favoris/ }).tap();
    await attendreTitres(page, ['Gamme majeure']);
    await expect(tri).toBeVisible();   // les réglages restent dépliés après un choix
    await tri.selectOption({ label: 'A → Z' });
    await expect(bascule(page)).toHaveText('Trier et filtrer · 2');
    await bascule(page).tap();
    await expect(tri).toBeHidden();
    await expect(bascule(page)).toHaveClass(/ex-view-toggle-on/);
    await expect(bascule(page)).toHaveAttribute('aria-label', /2 réglages actifs, 1 sur 4 affiché/);
    // Rechargé : le filtre est toujours là, et le bouton le dit sans rien déplier.
    await page.reload();
    await ouvrirChapitre(page, 'Technique');
    await attendreTitres(page, ['Gamme majeure']);
    await expect(bascule(page)).toHaveText('Trier et filtrer · 2');
    await bascule(page).tap();
    await page.getByRole('button', { name: 'Réinitialiser' }).tap();
    await attendreTitres(page, ['Gamme majeure', 'Arpèges', 'Chromatismes', 'Saut de cordes']);
    await expect(bascule(page)).toHaveText('Trier et filtrer');
  });

  test('« ＋ Note » est sur la ligne du titre ; téléphone tourné, il revient au-dessus des sous-dossiers, et la note s\'écrit toujours', async ({ ouvrirAppli }, info) => {
    const page = await ouvrirTel(ouvrirAppli, technique());
    await ouvrirChapitre(page, 'Technique');
    const plus = page.locator('.folder-note-add');
    await expect(plus).toHaveCount(1);
    const [t, n] = [(await titreOuvert(page).boundingBox())!, (await plus.boundingBox())!];
    expect(Math.abs(t.y + t.height / 2 - (n.y + n.height / 2)), 'même ligne que le titre').toBeLessThanOrEqual(4);
    const { portrait, paysage } = tailles(page, info.project.name);
    await page.setViewportSize(paysage);
    await expect(page.locator('.folder-note > .folder-note-add')).toBeVisible();
    await page.setViewportSize(portrait);
    await expect(page.locator('#breadcrumb > .folder-note-add')).toBeVisible();
    await plus.tap();
    await expect(plus).toHaveCount(0);
    const zone = page.locator('.folder-note-edit');
    await expect(zone).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('#breadcrumb > .folder-note-add')).toBeVisible();   // abandon : le bouton est revenu à sa place
    await plus.tap();
    await zone.fill('À 60 au métronome');
    await zone.blur();
    await expect(page.locator('.folder-note-view')).toHaveText('À 60 au métronome');
    await expect(plus).toHaveCount(0);
  });

  test('balayer la ligne des sous-dossiers la fait défiler sans rien déplacer, ouvrir ni dérouler de menu @critique', async ({ ouvrirAppli, page, browserName }) => {
    test.fixme(browserName === 'webkit', SANS_DOIGT);
    await ouvrirTel(ouvrirAppli, technique(SIX));
    await ouvrirChapitre(page, 'Technique');
    const b = (await sousDossier(page, 'Slap').boundingBox())!;
    const y = b.y + b.height / 2, x = b.x + b.width / 2;
    const d = await doigt(page);
    // Balayage : la ligne défile.
    await d.pose(x, y);
    for (let i = 1; i <= 10; i++) await d.bouge(x - i * 12, y);
    await d.leve();
    await expect.poll(() => rangee(page).evaluate((e) => e.scrollLeft)).toBeGreaterThan(40);
    expect(await dossiersEnregistres(page)).toEqual(SIX);
    await expect(titreOuvert(page)).toHaveText('Technique');
    await expect(menuContextuel(page)).toHaveCount(0);

    await d.ferme();
  });

  test('appui long sur un sous-dossier puis glisser sans lever le doigt : le menu se referme et le dossier change de place, enregistré @critique', async ({ ouvrirAppli, page, browserName }) => {
    test.fixme(browserName === 'webkit', SANS_DOIGT);
    await ouvrirTel(ouvrirAppli, technique(SIX));
    await ouvrirChapitre(page, 'Technique');
    const d = await doigt(page);
    const s = (await sousDossier(page, 'Slap').boundingBox())!, m = (await sousDossier(page, 'Main gauche').boundingBox())!;
    const y = s.y + s.height / 2;
    await d.pose(s.x + s.width / 2, y);
    await expect(menuContextuel(page)).toBeVisible();
    const [de, vers] = [s.x + s.width / 2, m.x + 14];
    for (let i = 1; i <= 12; i++) await d.bouge(de + (vers - de) * i / 12, y);
    await expect(menuContextuel(page)).toHaveCount(0);
    await d.leve();
    await d.ferme();
    await expect(sousDossiers(page)).toHaveText(['Slap', 'Main gauche', ...SIX.slice(2)]);
    await expect.poll(() => dossiersEnregistres(page)).toEqual(['Slap', 'Main gauche', ...SIX.slice(2)]);
    await expect(titreOuvert(page)).toHaveText('Technique');   // le relâchement n'ouvre pas le dossier
    await expect(page.locator('.drag-ghost')).toHaveCount(0);
  });

  test('la ligne des sous-dossiers reste où on l\'a fait glisser quand la page se redessine', async ({ ouvrirAppli }) => {
    const page = await ouvrirTel(ouvrirAppli, technique(SIX));
    await ouvrirChapitre(page, 'Technique');
    await rangee(page).evaluate((e) => { e.scrollLeft = 120; });
    await expect.poll(() => rangee(page).evaluate((e) => Math.round(e.scrollLeft))).toBe(120);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));   // l'événement « scroll » est passé
    await toucher(ligneDepart(page, 'Arpèges').locator('.exercise-row'));
    await expect(ligneDepart(page, 'Arpèges')).not.toHaveClass(/collapsed/);
    expect(await rangee(page).evaluate((e) => Math.round(e.scrollLeft))).toBe(120);
  });
});

test.describe('Liste des sessions au téléphone @mobile', () => {
  const sessions = (extra: Record<string, unknown> = {}) => {
    const e = etatSession(['Alpha', 'Bravo'], [{ nom: 'Matin', exercices: [['Alpha', 5]], onglets: ['ong'] }, { nom: 'Soir', exercices: [['Bravo', 5]] }], extra);
    e.instruments[0].categories[0].exercises[0].links = [{ id: 'l1', label: 'Site', url: 'https://exemple.fr/a' }];
    return e;
  };
  const autres = (page: Page, nom: string) => ligneSession(page, nom).getByRole('button', { name: 'Autres actions de la session' });
  const lancer = (page: Page, nom: string) => ligneSession(page, nom).getByRole('button', { name: 'Lancer cette session' });

  test('« Lancer » et « ⋯ » font 44 px, « Lancer » au bout de la ligne, sans petit bouton à côté ; il lance @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirTel(ouvrirAppli, sessions());
    await ouvrirSessions(page);
    const [l, a] = [await taille(lancer(page, 'Matin')), await taille(autres(page, 'Matin'))];
    for (const t of [l, a]) { expect(t.l).toBeGreaterThanOrEqual(44); expect(t.h).toBeGreaterThanOrEqual(44); }
    expect(l.x, '« Lancer » est le dernier').toBeGreaterThanOrEqual(a.x + a.l);
    await expect(ligneSession(page, 'Matin').locator('.gs-session-actions button:visible')).toHaveCount(2);
    await sansDefilementHorizontal(page);
    await lancer(page, 'Matin').tap();
    await expect(page.getByRole('progressbar', { name: 'Avancement de la session' })).toBeVisible();
  });

  test('« ⋯ » : liens seulement s\'il y en a, archiver, et supprimer en dernier, avec sa confirmation @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirTel(ouvrirAppli, sessions());
    await ouvrirSessions(page);
    await autres(page, 'Matin').tap();
    await expect(menuContextuel(page).getByRole('button')).toHaveText(['Liens et pièces jointes…', 'Archiver', 'Supprimer…']);
    for (const b of await menuContextuel(page).getByRole('button').all()) expect((await taille(b)).h).toBeGreaterThanOrEqual(30);
    await page.touchscreen.tap(6, 6);
    await expect(menuContextuel(page)).toHaveCount(0);
    await autres(page, 'Soir').tap();
    await expect(menuContextuel(page).getByRole('button')).toHaveText(['Archiver', 'Supprimer…']);
    await menuContextuel(page).getByRole('button', { name: 'Archiver' }).tap();
    await expect(ligneSession(page, 'Soir')).toHaveCount(0);
    expect((await sessionEnregistree(page, 'Soir'))?.archivee).toBe(true);
    await autres(page, 'Matin').tap();
    await menuContextuel(page).getByRole('button', { name: 'Supprimer…' }).tap();
    await expect(ligneSession(page, 'Matin')).toBeVisible();   // rien n'est supprimé avant la confirmation
    await confirmer(page, /Supprimer/);
    await expect(ligneSession(page, 'Matin')).toHaveCount(0);
  });

  test('dans un onglet, la dernière action est « Retirer de cet onglet » : la session reste dans « Tout »', async ({ ouvrirAppli }) => {
    const page = await ouvrirTel(ouvrirAppli, sessions({ sessionFolders: [{ id: 'ong', name: 'Quotidien', instrumentId: 'esp-0' }] }));
    await ouvrirSessions(page);
    await ongletListe(page, /^Quotidien/).tap();
    await autres(page, 'Matin').tap();
    await expect(menuContextuel(page).getByRole('button').last()).toHaveText('Retirer de cet onglet');
    await menuContextuel(page).getByRole('button', { name: 'Retirer de cet onglet' }).tap();
    await expect(ligneSession(page, 'Matin')).toHaveCount(0);
    await ongletListe(page, /^Tout/).tap();
    await expect(ligneSession(page, 'Matin')).toBeVisible();
    await expect(boutonHaut(page, 'Session guidée')).toHaveClass(/active/);
  });
});
