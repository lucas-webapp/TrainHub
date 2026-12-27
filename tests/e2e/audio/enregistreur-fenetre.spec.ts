// MODULE « audio » — ENREGISTREUR, TAILLE DE LA FENÊTRE (v305, 27/12/2026, faux micro) : élargie, les boutons gardent la largeur de leur texte et la place va à l'onde ; « Raccourcir » ne décale rien ;
// fenêtre basse, « Retouches fines » restent atteignables ; la taille choisie est retenue. La disposition suit la taille de la FENÊTRE (`.rec-wide`, `.rec-low`), pas celle de l'écran.
import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import * as A from './aide-audio';

type Taille = { width: number; height: number };
const ouvrirA = async (page: Page, ouvrirAppli: (o?: any) => Promise<Page>, taille?: Taille) => {
  await A.espionnerSon(page);
  await ouvrirAppli({ accueil: 'jamais', etat: A.etatFiche(['Gamme']), ...(taille ? { reglages: { 'trainhub.panelSizes.v1': JSON.stringify({ 'recorder-panel': taille }) } } : {}) });
  return A.ouvrirEnregistreur(page);
};
const onde = (rec: Locator) => rec.locator('canvas.rec-wave-cv');
const hauteur = async (l: Locator) => (await l.boundingBox())!.height;
/** Les boutons visibles (hors poignées et croix) : texte et largeur. */
const boutons = (rec: Locator) => rec.locator('button:visible').evaluateAll((l) => l.map((b) => ({ texte: (b.textContent || '').trim(), largeur: Math.round(b.getBoundingClientRect().width) })));
/** Rien ne dépasse de la fenêtre en largeur. */
const deborde = (rec: Locator) => rec.evaluate((p) => { const r = p.getBoundingClientRect(); return [...p.querySelectorAll('button, input, select, canvas')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.right > r.right + 1 || b.left < r.left - 1); }).map((e) => e.className); });

test.describe('Audio : enregistreur, taille de la fenêtre @audio @micro @ordinateur', () => {
  test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 1280, height: 900 }); });

  for (const [largeur, haut, ondeMin] of [[540, 700, 200], [700, 700, 230], [1000, 840, 350]] as const) {
    test(`fenêtre de ${largeur} × ${haut} : boutons à leur largeur, onde agrandie, pied visible @critique`, async ({ page, ouvrirAppli }) => {
      const rec = await ouvrirA(page, ouvrirAppli, { width: largeur, height: haut });
      expect((await A.declencheur(rec).boundingBox())!.width, '« S\'enregistrer »').toBeLessThanOrEqual(300);
      await A.priseDe(page, rec, 2);
      await expect.poll(() => hauteur(onde(rec)), { message: 'la place gagnée va à l\'onde' }).toBeGreaterThanOrEqual(ondeMin);
      await rec.getByRole('button', { name: 'Raccourcir' }).click();
      const liste = await boutons(rec);
      expect(liste.length).toBeGreaterThan(6);
      for (const b of liste) expect(b.largeur, `« ${b.texte} »`).toBeLessThanOrEqual(280);
      for (const nom of [/^Début de la prise gardée/, /^Fin de la prise gardée/]) expect((await rec.getByRole('textbox', { name: nom }).boundingBox())!.width).toBeLessThanOrEqual(110);
      const nom = (await A.nomPrise(rec).boundingBox())!, dest = (await A.destinationPrise(rec).boundingBox())!;
      expect(Math.abs(nom.y - dest.y), '« Nom » et « Ranger dans » côte à côte').toBeLessThanOrEqual(2);
      expect(dest.x).toBeGreaterThan(nom.x + nom.width);
      expect(await deborde(rec)).toEqual([]);
      for (const b of [A.enregistrerSon(rec), rec.getByRole('button', { name: 'Recommencer' }), rec.getByRole('button', { name: 'Jeter' })]) await expect(b).toBeInViewport({ ratio: 1 });
      await A.deplier(rec, '.rec-fine');
      expect(await deborde(rec)).toEqual([]);
      await expect(A.enregistrerSon(rec)).toBeInViewport({ ratio: 1 });
    });
  }

  test('« Raccourcir » dans une grande fenêtre : ni l\'onde ni les boutons ne bougent @critique', async ({ page, ouvrirAppli }) => {
    const rec = await ouvrirA(page, ouvrirAppli, { width: 1000, height: 840 });
    await A.priseDe(page, rec, 2);
    await expect.poll(() => hauteur(onde(rec))).toBeGreaterThan(300);
    const reperes = [onde(rec), rec.locator('.rec-wave-play'), A.nomPrise(rec), A.enregistrerSon(rec)];
    const places = async () => { const r = []; for (const l of reperes) { const b = (await l.boundingBox())!; r.push([Math.round(b.x), Math.round(b.y), Math.round(b.height)]); } return r; };
    const avant = await places();
    await rec.getByRole('button', { name: 'Raccourcir' }).click();
    await expect(rec.getByRole('textbox', { name: /^Début de la prise gardée/ })).toBeVisible();
    expect(await places()).toEqual(avant);
    await rec.getByRole('button', { name: 'Zoomer (autour' }).click();
    await expect(rec.locator('.rec-wave-zoomread')).toHaveText('×2.0');
    expect(await places()).toEqual(avant);
  });

  test('fenêtre basse, « Retouches fines » ouvertes : l\'onde ne recouvre plus les commandes @critique', async ({ page, ouvrirAppli }) => {
    await page.setViewportSize({ width: 1280, height: 480 });
    const rec = await ouvrirA(page, ouvrirAppli, { width: 900, height: 440 });
    await A.priseDe(page, rec, 2);
    await A.deplier(rec, '.rec-fine');
    await rec.getByRole('button', { name: 'Au plus fort' }).click();   // un vrai clic : échoue si l'onde est par-dessus
    await expect(rec.locator('.rec-wave-vval')).not.toHaveText('0 dB');
    await A.nomPrise(rec).click();
    await A.nomPrise(rec).fill('Basse');
    await expect(A.nomPrise(rec)).toBeFocused();
    await expect(A.enregistrerSon(rec)).toBeInViewport({ ratio: 1 });
  });

  test('fenêtre rendue petite sur l\'écran de départ : la prise a la place qu\'il faut, puis la fenêtre retrouve sa taille', async ({ page, ouvrirAppli }) => {
    const rec = await ouvrirA(page, ouvrirAppli, { width: 420, height: 300 });
    await expect.poll(() => hauteur(rec)).toBeLessThanOrEqual(301);
    await A.priseDe(page, rec, 2);
    expect(await hauteur(rec)).toBeGreaterThanOrEqual(499);
    await expect(rec.locator('.rec-wave-play')).toBeInViewport({ ratio: 1 });
    await expect(A.enregistrerSon(rec)).toBeInViewport({ ratio: 1 });
    await rec.getByRole('button', { name: 'Recommencer' }).click();
    await expect.poll(() => hauteur(rec)).toBeLessThanOrEqual(301);
  });

  test('étirer la fenêtre par le coin : l\'onde suit en direct, dans les deux sens, et la taille est retenue à la réouverture', async ({ page, ouvrirAppli }) => {
    const rec = await ouvrirA(page, ouvrirAppli);
    await A.priseDe(page, rec, 2);
    expect(await hauteur(onde(rec))).toBeLessThanOrEqual(171);
    const taille = async () => { const b = (await rec.boundingBox())!; return { l: Math.round(b.width), h: Math.round(b.height) }; };
    // la fenêtre naît contre le bord droit : on la ramène à gauche par son titre, puis on tire le coin
    const titre = (await rec.locator('.rec-title-text').boundingBox())!;
    await page.mouse.move(titre.x + 150, titre.y + 8); await page.mouse.down(); await page.mouse.move(titre.x - 300, titre.y - 200, { steps: 8 }); await page.mouse.move(180, 20, { steps: 8 }); await page.mouse.up();
    const tirer = async (l: number, h: number) => {
      const b = (await rec.boundingBox())!;
      await page.mouse.move(b.x + b.width - 5, b.y + b.height - 5); await page.mouse.down(); await page.mouse.move(b.x + l - 5, b.y + h - 5, { steps: 12 }); await page.mouse.up();
    };
    await tirer(960, 800);
    await expect.poll(async () => (await taille()).l).toBeGreaterThan(900);
    await expect.poll(() => hauteur(onde(rec))).toBeGreaterThan(300);
    await tirer(640, 600);
    await expect.poll(async () => (await taille()).l).toBeLessThan(700);
    await expect.poll(() => hauteur(onde(rec)), { message: 'l\'onde rétrécit aussi' }).toBeLessThan(200);
    const choisie = await taille();
    await rec.getByRole('button', { name: 'Fermer l\'enregistreur' }).click();
    await A.ouvrirEnregistreur(page);
    await expect.poll(async () => { const t = await taille(); return Math.abs(t.l - choisie.l) + Math.abs(t.h - choisie.h); }).toBeLessThanOrEqual(3);
  });
});
