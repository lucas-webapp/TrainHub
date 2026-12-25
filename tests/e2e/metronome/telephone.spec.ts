// MODULE « metronome » — AU TÉLÉPHONE (≤ 700 px). Observé en boîte noire (playwright-cli et projets mobile-android / mobile-iphone, 25/11/2026) : le bouton « Métronome » est une icône de la barre du haut ; la fenêtre
// flottante tient dans l'écran ; épinglée, elle devient une petite barre EN BAS (v304), que ▴ déplie en volet (▾ la réduit) ; le curseur de volume est derrière un bouton « Volume ». Aucune barre de défilement horizontale.
import { test, expect } from '../support/fixtures';
import { boutonOptionsMetro, fiche, ouvrirTechnique } from '../fiche/aide-fiche';
import { alArret, appuyer, attendreEtat, boutonVolume, chrono, curseurVolume, enLecture, flottant, jouer, metro, moins10, ouvrir, ouvrirEtEpingler, punaise, DEJA_EPINGLE, boutonMetronome, ouvrirMetro, pastilles, plus10, plus1, formule, valeurTempo, volet, saisirTempo } from './aide-metronome';

const debordeHorizontalement = (page: import('@playwright/test').Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);

test.describe('Métronome : au téléphone @metronome @mobile', () => {
  test('la fenêtre s\'ouvre dans l\'écran, joue, s\'arrête et se ferme @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirMetro(ouvrirAppli);
    await ouvrir(page);
    await expect(flottant(page)).toBeVisible();
    const b = (await metro(page).boundingBox())!, v = page.viewportSize()!;
    expect(b.x).toBeGreaterThanOrEqual(-1);
    expect(b.x + b.width, 'la fenêtre ne déborde pas à droite').toBeLessThanOrEqual(v.width + 1);
    await expect(jouer(page)).toBeInViewport();
    await jouer(page).click();
    await enLecture(page);
    await expect(chrono(page)).not.toHaveText('00:00', { timeout: 5_000 });
    await jouer(page).click();
    await alArret(page);
    await metro(page).getByRole('button', { name: 'Fermer', exact: true }).click();
    await expect(metro(page)).toBeHidden();
    expect(await debordeHorizontalement(page)).toBe(false);
  });

  test('tempo (+1, +10, saisie) et mesure se règlent du doigt', async ({ page, ouvrirAppli }) => {
    await ouvrirMetro(ouvrirAppli);
    await ouvrir(page);
    await appuyer(plus1(page));
    await expect(valeurTempo(page)).toHaveText('101');
    await appuyer(plus10(page));
    await expect(valeurTempo(page)).toHaveText('111');
    await appuyer(moins10(page));
    await expect(valeurTempo(page)).toHaveText('101');
    await saisirTempo(page, 72);
    await expect(valeurTempo(page)).toHaveText('72');
    await formule(page, '3/4').click();
    await expect(pastilles(page)).toHaveCount(3);
    await attendreEtat(page, (m) => [m.bpm, m.beatsPerMeasure], [72, 3]);
  });

  test('le volume se règle par le bouton « Volume »', async ({ page, ouvrirAppli }) => {
    await ouvrirMetro(ouvrirAppli);
    await ouvrir(page);
    await expect(boutonVolume(page)).toBeVisible();
    await expect(curseurVolume(page)).toBeHidden();   // le curseur en ligne est réservé à l'ordinateur
    await boutonVolume(page).click();
    const curseur = metro(page).locator('input.metro-volume-slider');
    await expect(curseur).toBeVisible();
    await curseur.fill('30');
    await attendreEtat(page, (m) => m.volume, 0.3);
  });

  test('épinglé, le métronome est un volet EN BAS de l\'écran ; ▾ le réduit, ▴ le rouvre, ✕ le ferme', async ({ page, ouvrirAppli }) => {
    await ouvrirMetro(ouvrirAppli);
    await ouvrirEtEpingler(page);
    const v = page.viewportSize()!;
    const b = (await volet(page).boundingBox())!;
    expect(b.x).toBeLessThanOrEqual(1);
    expect(b.width).toBeGreaterThanOrEqual(v.width - 2);
    expect(Math.round(b.y + b.height), 'collé au bas de l\'écran').toBe(v.height);
    expect(b.y, 'ne couvre pas tout l\'écran').toBeGreaterThan(v.height * 0.25);
    expect(await debordeHorizontalement(page)).toBe(false);
    await jouer(page).click();
    await enLecture(page);
    await volet(page).getByRole('button', { name: 'Réduire le métronome' }).click();
    await expect.poll(async () => (await volet(page).boundingBox())!.height).toBeLessThan(b.height / 2);
    await expect(jouer(page)).toBeVisible();   // le gros bouton reste là, réduit
    await enLecture(page);
    await volet(page).getByRole('button', { name: 'Agrandir le métronome' }).click();
    await expect.poll(async () => (await volet(page).boundingBox())!.height).toBeGreaterThan(b.height - 5);
    await volet(page).getByRole('button', { name: 'Fermer le métronome' }).click();
    await expect(volet(page)).toBeHidden();
  });

  // v304 (« oui, petite barre ») : l'épingle donne directement une barre d'une ligne ; ▴ rend le volet entier.
  const tempoBarre = (page: import('@playwright/test').Page) => volet(page).locator('.metro-compact-bpm');

  test('l\'épingle donne une petite barre d\'une ligne : tempo, − / +, Jouer ; la fiche reste lisible au-dessus @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirMetro(ouvrirAppli);
    await ouvrir(page);
    await expect(punaise(page)).toHaveAttribute('title', /petite barre/);
    await punaise(page).click();
    await expect(volet(page)).toBeVisible();
    const h = page.viewportSize()!.height;
    await expect.poll(async () => (await volet(page).boundingBox())!.height, { message: 'une seule ligne' }).toBeLessThan(80);
    expect((await volet(page).boundingBox())!.height / h).toBeLessThan(0.15);
    const boutons = ["Baisser le tempo d'un BPM", "Monter le tempo d'un BPM", 'Agrandir le métronome', 'Fermer le métronome'].map((n) => volet(page).getByRole('button', { name: n }));
    const milieux: number[] = [];
    for (const b of [...boutons, jouer(page)]) { await expect(b).toBeInViewport({ ratio: 1 }); const r = (await b.boundingBox())!; expect(r.height).toBeGreaterThanOrEqual(43); milieux.push(r.y + r.height / 2); }
    expect(Math.max(...milieux) - Math.min(...milieux), 'tout est sur la même ligne').toBeLessThan(3);
    await expect(volet(page).locator('.metro-dial')).toBeHidden();
    expect(await debordeHorizontalement(page)).toBe(false);
    await boutons[1].tap(); await boutons[1].tap(); await boutons[0].tap();
    await expect(tempoBarre(page)).toContainText('101');
    await attendreEtat(page, (m) => m.bpm, 101);
    await jouer(page).tap();
    await enLecture(page);
    await jouer(page).tap();
    await alArret(page);
  });

  test('doigt maintenu sur + : le tempo défile, et s\'arrête quand on lâche', async ({ page, ouvrirAppli }) => {
    await ouvrirMetro(ouvrirAppli, ['Gamme'], { reglages: DEJA_EPINGLE });
    await boutonMetronome(page).click();
    const plus = volet(page).getByRole('button', { name: "Monter le tempo d'un BPM" }), lu = async () => Number(/\d+/.exec(await tempoBarre(page).innerText())![0]);
    await expect(plus).toBeVisible();
    await plus.dispatchEvent('pointerdown', { button: 0, pointerId: 1 });
    await expect.poll(lu).toBeGreaterThanOrEqual(105);
    await plus.dispatchEvent('pointerup', { button: 0, pointerId: 1 });
    await plus.dispatchEvent('click');   // le navigateur envoie un clic au lâcher : il ne doit pas ajouter un BPM de plus
    const v = await lu();
    await attendreEtat(page, (m) => m.bpm, v);
    expect(await lu()).toBe(v);
  });

  test('déplié par ▴ puis fermé et rouvert, il redevient une petite barre', async ({ page, ouvrirAppli }) => {
    await ouvrirMetro(ouvrirAppli, ['Gamme'], { reglages: DEJA_EPINGLE });
    await boutonMetronome(page).click();
    await expect(volet(page).locator('.metro-dial')).toBeHidden();
    await volet(page).getByRole('button', { name: 'Agrandir le métronome' }).click();
    await expect(volet(page).locator('.metro-dial')).toBeVisible();
    await volet(page).getByRole('button', { name: 'Fermer le métronome' }).click();
    await expect(volet(page)).toBeHidden();
    await boutonMetronome(page).click();
    await expect(volet(page).getByRole('button', { name: 'Agrandir le métronome' })).toBeVisible();
    await expect(volet(page).locator('.metro-dial')).toBeHidden();
    await expect(jouer(page)).toBeInViewport({ ratio: 1 });
  });

  test('épinglé, régler le métronome d\'un exercice (engrenage) montre tout le volet, avec « Enregistrer » et « Annuler »', async ({ page, ouvrirAppli }) => {
    await ouvrirMetro(ouvrirAppli, ['Gamme'], { reglages: DEJA_EPINGLE });
    await ouvrirTechnique(page);
    await fiche(page, 'Gamme').getByText('Gamme').or(fiche(page, 'Gamme').locator('.exercise-row')).first().tap();   // la fiche est fermée au départ
    await boutonOptionsMetro(fiche(page, 'Gamme')).click();
    await expect(metro(page).getByText('Réglage pour « Gamme »')).toBeVisible();
    await expect(metro(page).getByRole('button', { name: 'Enregistrer', exact: true })).toBeVisible();
    await expect(metro(page).locator('.metro-dial')).toBeVisible();
    await metro(page).getByRole('button', { name: 'Annuler', exact: true }).click();
    await expect(metro(page)).toHaveCount(0);
  });
});
