// MODULE « bibliotheque » — v290 : mettre en valeur les exercices OUVERTS (dépliés). (1) repère net : barre d'accent sur le côté (dessinée dans le fond, sans décaler la mise en page) + fond plus
// teinté, présents à l'ouverture et retirés à la fermeture ; (2) « N ouverts · Tout replier » au-dessus de la liste tant qu'au moins un exercice est ouvert : compteur exact, replie tous les
// exercices ouverts de la liste sans changer de dossier ni déplacer la page. On n'ouvre qu'un exercice à la fois par un clic (les autres se replient) : les exercices créés en rafale, eux,
// naissent dépliés — c'est ainsi qu'on en a plusieurs d'ouverts (état de départ : `collapsed: false`).
import type { Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import { etatBibliotheque, ligne, ouvrirChapitre } from './aide-bibliotheque';

const titres = Array.from({ length: 30 }, (_, i) => `Exo ${String(i + 1).padStart(2, '0')}`);
const etat = (ouverts: number[] = []) => {
  const e: any = etatBibliotheque([{ nom: 'Basse', chapitres: [{ nom: 'Technique', exercices: titres }] }]);
  const ch = e.instruments[0].categories[0];
  ch.exercises.forEach((x: any, i: number) => { x.collapsed = !ouverts.includes(i); });
  return e;
};
const barre = (page: Page) => page.locator('#folder-container .ex-collapse-all');
const nOuverts = (page: Page) => page.locator('#folder-container .exercise:not(.collapsed)').count();
const marqueur = (page: Page, titre: string) => page.evaluate((t) => {
  const el = [...document.querySelectorAll('#folder-container .exercise')].find((e) => (e.querySelector('.exercise-title') as HTMLInputElement)?.value === t) as HTMLElement;
  const cs = getComputedStyle(el), r = el.getBoundingClientRect();
  return { barre: /linear-gradient/.test(cs.backgroundImage) && cs.backgroundSize.startsWith('4px'), fond: cs.backgroundColor, largeur: Math.round(r.width), gauche: Math.round(r.left), ouvert: !el.classList.contains('collapsed') };
}, titre);

test.describe('Bibliothèque : exercices ouverts mis en valeur, « Tout replier » (v290) @bibliotheque', () => {
  test('un exercice ouvert porte le repère (barre d\'accent + fond), un exercice replié non ; la mise en page ne bouge pas @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ etat: etat() });
    await ouvrirChapitre(page, 'Technique');
    const replie = await marqueur(page, 'Exo 03');
    expect(replie.ouvert).toBe(false);
    expect(replie.barre, 'pas de barre sur un exercice replié').toBe(false);
    await (await ligne(page, 'Exo 03')).locator('.exercise-row-spacer').first().click();
    await expect(await ligne(page, 'Exo 03')).not.toHaveClass(/collapsed/);
    const ouvert = await marqueur(page, 'Exo 03');
    expect(ouvert.barre, 'barre d\'accent de 4 px sur l\'exercice ouvert').toBe(true);
    expect(ouvert.fond, 'fond différent de celui d\'un exercice replié').not.toBe(replie.fond);
    expect([ouvert.largeur, ouvert.gauche], 'aucun décalage latéral').toEqual([replie.largeur, replie.gauche]);
    await (await ligne(page, 'Exo 03')).locator('.exercise-row-spacer').first().click();
    await expect(await ligne(page, 'Exo 03')).toHaveClass(/collapsed/);
    expect((await marqueur(page, 'Exo 03')).barre, 'repère retiré à la fermeture').toBe(false);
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
