// MODULE « bibliotheque » — v290 : mettre en valeur les exercices OUVERTS (dépliés). (1) repère net (v312) : cadre complet de 2 px, bandeau de titre et fond aux
// couleurs du chapitre, dans tous les thèmes et sans décalage latéral, présents à l'ouverture et retirés à la fermeture ; (2) « N ouverts · Tout replier » au-dessus de la liste tant qu'au moins un exercice est ouvert : compteur exact, replie tous les
// exercices ouverts de la liste sans changer de dossier ni déplacer la page. On n'ouvre qu'un exercice à la fois par un clic (les autres se replient) : les exercices créés en rafale, eux,
// naissent dépliés — c'est ainsi qu'on en a plusieurs d'ouverts (état de départ : `collapsed: false`).
import type { Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import { aspectFiche } from '../support/fiche-ouverte';
import { etatBibliotheque, ligne, menuContextuel, ouvrirChapitre } from './aide-bibliotheque';

const titres = Array.from({ length: 30 }, (_, i) => `Exo ${String(i + 1).padStart(2, '0')}`);
const etat = (ouverts: number[] = []) => {
  const e: any = etatBibliotheque([{ nom: 'Basse', chapitres: [{ nom: 'Technique', exercices: titres }] }]);
  const ch = e.instruments[0].categories[0];
  ch.exercises.forEach((x: any, i: number) => { x.collapsed = !ouverts.includes(i); });
  return e;
};
const barre = (page: Page) => page.locator('#folder-container .ex-collapse-all');
const nOuverts = (page: Page) => page.locator('#folder-container .exercise:not(.collapsed)').count();

test.describe('Bibliothèque : exercices ouverts mis en valeur, « Tout replier » (v290) @bibliotheque', () => {
  test('un exercice ouvert est encadré, avec un bandeau de titre et un fond teintés ; un exercice replié non ; rien ne se décale @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ etat: etat() });
    await ouvrirChapitre(page, 'Technique');
    const fiche = await ligne(page, 'Exo 03');
    // Hauteur du titre comptée depuis le premier exercice de la liste : la barre « 1 ouvert · Tout replier », qui s'ajoute au-dessus, n'entre pas dans la mesure.
    const haut = () => fiche.locator('.exercise-title').evaluate((e) => e.getBoundingClientRect().top - document.querySelector('#folder-container .exercise')!.getBoundingClientRect().top);
    const replie = await aspectFiche(fiche);
    expect(replie, 'une ligne fermée n\'a ni double trait ni bandeau').toMatchObject({ doubleTrait: false, bandeau: false });
    const avantHaut = await haut();
    await fiche.locator('.exercise-row-spacer').first().click();
    await expect(fiche).not.toHaveClass(/collapsed/);
    const ouvert = await aspectFiche(fiche);
    expect(ouvert, 'cadre complet, bandeau d\'un bord à l\'autre').toMatchObject({ cadreComplet: true, doubleTrait: true, bandeau: true, bandeauBordABord: true });
    expect(ouvert.cadre, 'cadre d\'une autre couleur que celui d\'une ligne fermée').not.toBe(replie.cadre);
    expect(ouvert.fond, 'fond différent de celui d\'une ligne fermée').not.toBe(replie.fond);
    expect([ouvert.largeur, ouvert.gauche], 'aucun décalage latéral').toEqual([replie.largeur, replie.gauche]);
    expect(Math.abs((await haut()) - avantHaut), 'le titre reste sous le doigt').toBeLessThanOrEqual(8);
    await fiche.locator('.exercise-row-spacer').first().click();
    await expect(fiche).toHaveClass(/collapsed/);
    expect(await aspectFiche(fiche), 'repère retiré à la fermeture').toEqual(replie);
  });

  const themes: Record<string, Record<string, string>> = {
    sombre: {}, clair: { 'trainhub.theme.v1': 'light' }, 'verre dépoli': { 'trainhub.glass.v1': '1' }, 'verre dépoli clair': { 'trainhub.glass.v1': '1', 'trainhub.theme.v1': 'light' }, 'sans halo': { 'trainhub.halo.v1': 'off' },
  };
  for (const [nom, reglages] of Object.entries(themes)) {
    test(`thème ${nom} : la fiche ouverte se distingue d'une ligne fermée, même quand celle-ci montre sa note fixe @critique`, async ({ ouvrirAppli }) => {
      const e = etat([2]); e.instruments[0].categories[0].exercises[1].fixedNotes = 'Gmaj';
      const page = await ouvrirAppli({ etat: e, reglages });
      await ouvrirChapitre(page, 'Technique');
      const fermee = await ligne(page, 'Exo 02'), ouverte = await ligne(page, 'Exo 03');
      await expect(fermee.locator('.exercise-fixed-view')).toBeVisible();
      const f = await aspectFiche(fermee), o = await aspectFiche(ouverte);
      expect(f).toMatchObject({ doubleTrait: false, bandeau: false });
      expect(o).toMatchObject({ cadreComplet: true, doubleTrait: true, bandeau: true, bandeauBordABord: true });
      expect(o.cadre).not.toBe(f.cadre);
      expect(o.fond).not.toBe(f.fond);
      // Un peu d'air de chaque côté : le cadre ne touche pas les lignes voisines.
      const [a, b, c] = await Promise.all([fermee, ouverte, await ligne(page, 'Exo 04')].map(async (l) => (await l.boundingBox())!));
      expect(b.y - (a.y + a.height), 'air au-dessus').toBeGreaterThanOrEqual(3);
      expect(c.y - (b.y + b.height), 'air en dessous').toBeGreaterThanOrEqual(3);
    });
  }

  // v313 : « au doigt » = pointeur principal grossier (téléphones, tablette) ; à la souris, rien ne change.
  const auDoigt = (page: Page) => page.evaluate(() => matchMedia('(pointer: coarse)').matches);
  const milieuTitre = async (page: Page, titre: string) => {
    const champ = (await ligne(page, titre)).locator('.exercise-title');
    await champ.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    const b = (await champ.boundingBox())!;
    return { champ, x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };

  test('titre d\'une fiche ouverte : au doigt, un appui court la replie sans clavier ; à la souris, un clic le modifie @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ etat: etat([2]) });
    await ouvrirChapitre(page, 'Technique');
    const fiche = await ligne(page, 'Exo 03');
    const { champ, x, y } = await milieuTitre(page, 'Exo 03');
    if (await auDoigt(page)) {
      await page.touchscreen.tap(x, y);
      await expect(fiche).toHaveClass(/collapsed/);
      await expect(champ).not.toBeFocused();
    } else {
      await page.mouse.click(x, y);
      await expect(champ).toBeFocused();
      await expect(fiche).not.toHaveClass(/collapsed/);
    }
  });

  test('au doigt, un appui long sur le titre d\'une fiche ouverte ouvre le menu, qui la renomme ; la fiche reste ouverte @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ etat: etat([2]) });
    await ouvrirChapitre(page, 'Technique');
    const { x, y } = await milieuTitre(page, 'Exo 03');
    const toucher = (type: string) => page.evaluate(([t, px, py]) => document.elementFromPoint(px as number, py as number)!
      .dispatchEvent(new PointerEvent(t as string, { pointerType: 'touch', bubbles: true, clientX: px as number, clientY: py as number })), [type, x, y]);
    if (await auDoigt(page)) {
      await toucher('pointerdown');
      await expect(menuContextuel(page)).toBeVisible();
      await toucher('pointerup');
    } else await page.mouse.click(x, y, { button: 'right' });
    await menuContextuel(page).getByRole('button', { name: 'Renommer…' }).click();
    const dialogue = page.getByRole('dialog');
    await dialogue.getByRole('textbox').fill('Gamme renommée');
    await dialogue.getByRole('button', { name: 'Renommer', exact: true }).click();
    const fiche = await ligne(page, 'Gamme renommée');
    await expect(fiche).not.toHaveClass(/collapsed/);
    await expect(fiche.locator('.exercise-title')).toHaveValue('Gamme renommée');
  });

  test('« N ouverts · Tout replier » : absent sans exercice ouvert, compteur exact (1, 3), nom accessible, replie tout sans changer de dossier @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ etat: etat() });
    await ouvrirChapitre(page, 'Technique');
    await expect(barre(page)).toHaveCount(0);
    await (await ligne(page, 'Exo 05')).locator('.exercise-row-spacer').first().click();
    await expect(barre(page)).toHaveText('1 ouvert · Tout replier');
    await expect(barre(page)).toHaveAttribute('aria-label', 'Tout replier : 1 exercice ouvert');
    await expect(barre(page)).toHaveAttribute('title', /Replier l'exercice ouvert/);
    const t = (await barre(page).boundingBox())!;
    expect(Math.min(t.width, t.height), 'cible tactile').toBeGreaterThanOrEqual(30);
  });

  test('trois exercices ouverts (comme après un ajout en rafale) : « 3 ouverts · Tout replier », il replie les trois, dans le même dossier, et c\'est enregistré @critique', async ({ ouvrirAppli }) => {
    const page2 = await ouvrirAppli({ etat: etat([1, 4, 9]) });
    await ouvrirChapitre(page2, 'Technique');
    expect(await nOuverts(page2)).toBe(3);
    await expect(barre(page2)).toHaveText('3 ouverts · Tout replier');
    await expect(barre(page2)).toHaveAttribute('aria-label', 'Tout replier : 3 exercices ouverts');
    await barre(page2).click();
    await expect(barre(page2)).toHaveCount(0);
    expect(await nOuverts(page2)).toBe(0);
    await expect(page2.locator('#breadcrumb .crumb-current')).toHaveText('Technique');   // même dossier
    await expect.poll(async () => (await page2.evaluate(() => JSON.parse(localStorage.getItem('trainhub.v1')!).instruments[0].categories[0].exercises.filter((e: any) => !e.collapsed).length))).toBe(0);   // enregistré
  });

  test('« Tout replier » ne déplace pas la page : le défilement est conservé @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ etat: etat([2, 6]) });
    await ouvrirChapitre(page, 'Technique');
    // La page est un peu défilée, le bouton restant à l'écran (il est en tête de liste : le clic ne doit pas avoir à faire défiler lui-même).
    const cible = await page.evaluate(() => Math.max(0, Math.round((document.querySelector('.ex-collapse-all') as HTMLElement).getBoundingClientRect().top + window.scrollY - 120)));
    await page.evaluate((y) => window.scrollTo(0, y), cible);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(cible);
    const haut = () => page.evaluate(() => (document.querySelector('#folder-container .exercise') as HTMLElement).getBoundingClientRect().top);
    const avantHaut = await haut();
    await barre(page).click();
    await expect(barre(page)).toHaveCount(0);
    expect(await page.evaluate(() => window.scrollY), 'la page ne remonte pas en haut').toBeGreaterThan(0);
    expect(Math.abs((await haut()) - avantHaut), 'la liste reste à la même place à l\'écran (la barre disparaît, la page se décale d\'autant)').toBeLessThanOrEqual(3);
  });

  test('au clavier : Tab jusqu\'au bouton, Entrée replie ; le texte en cours de saisie dans une note est gardé', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ etat: etat([2]) });
    await ouvrirChapitre(page, 'Technique');
    const fiche = await ligne(page, 'Exo 03');
    await fiche.getByRole('button', { name: /Note fixe/ }).first().click().catch(() => {});
    const zone = fiche.locator('textarea').first();
    if (await zone.isVisible()) { await zone.fill('à garder'); }
    await barre(page).focus();
    await page.keyboard.press('Enter');
    await expect(barre(page)).toHaveCount(0);
    await expect.poll(async () => (await page.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('trainhub.v1')!).instruments[0].categories[0].exercises[2])))).toContain('à garder');
  });
});
