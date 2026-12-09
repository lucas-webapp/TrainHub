// MODULE « outils » — AIDES : le CERCLE DES QUINTES. Figure fixe (SVG `.circle-of-fifths`, aucun élément cliquable) à trois couronnes : les 12 tonalités majeures (dehors), leurs relatives mineures (milieu), le nombre
// d'altérations de l'armure (centre). On relit les textes et leurs positions pour vérifier la théorie : une quinte (7 demi-tons) par cran dans le sens des aiguilles d'une montre, Do en haut, mineure relative
// à une tierce mineure sous la majeure, armure de 0 à 6 dièses d'un côté et 5 à 1 bémols de l'autre.
import { test, expect } from '../support/fixtures';
import { aides, hauteur, lireResume, ouvrirOutil, ouvrirOutils, regler } from './aide-outils';

type Texte = { texte: string; angle: number; rayon: number; classe: string };
async function lireCercle(page: import('@playwright/test').Page): Promise<Texte[]> {
  return aides(page).locator('.circle-of-fifths').evaluate((s) => {
    const [, , l, h] = s.getAttribute('viewBox')!.split(' ').map(Number);
    const cx = l / 2, cy = h / 2;
    return ([...s.querySelectorAll('text')] as SVGTextElement[]).map((t) => {
      const x = +t.getAttribute('x')! - cx, y = cy - +t.getAttribute('y')!;
      const angle = (Math.round((Math.atan2(x, y) * 180) / Math.PI) + 360) % 360;
      return { texte: t.textContent!.trim(), angle, rayon: Math.round(Math.hypot(x, y)), classe: t.getAttribute('class') || '' };
    });
  });
}
const parAngle = (l: Texte[], classe: string) => l.filter((t) => t.classe.includes(classe)).sort((a, b) => a.angle - b.angle);

const MAJEURES = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F'];
const MINEURES = ['Am', 'Em', 'Bm', 'F♯m', 'C♯m', 'G♯m', 'E♭m', 'B♭m', 'Fm', 'Cm', 'Gm', 'Dm'];
const ARMURES = ['0', '1♯', '2♯', '3♯', '4♯', '5♯', '6♯', '5♭', '4♭', '3♭', '2♭', '1♭'];

test.describe('Outils : cercle des quintes @outils', () => {
  test('36 repères : 12 majeures, 12 mineures relatives, 12 armures, tous lisibles dans la fenêtre @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'aides');
    const l = await lireCercle(page);
    expect(l).toHaveLength(36);
    expect(l.filter((t) => t.classe.includes('cof-major'))).toHaveLength(12);
    expect(l.filter((t) => t.classe.includes('cof-minor'))).toHaveLength(12);
    expect(l.filter((t) => t.classe.includes('cof-acc'))).toHaveLength(12);
    const f = (await aides(page).boundingBox())!, v = page.viewportSize()!;
    expect(f.x).toBeGreaterThanOrEqual(0);
    expect(f.x + f.width).toBeLessThanOrEqual(v.width + 1);
  });

  test('les majeures sont à 0°, 30°, 60°… dans l\'ordre des quintes, Do en haut, sens des aiguilles d\'une montre @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'aides');
    const m = parAngle(await lireCercle(page), 'cof-major');
    expect(m.map((t) => t.angle)).toEqual([0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330]);
    expect(m.map((t) => t.texte)).toEqual(MAJEURES);
  });

  test('chaque cran est une quinte juste (+ 7 demi-tons) et la boucle se ferme sur Do', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'aides');
    const h = parAngle(await lireCercle(page), 'cof-major').map((t) => hauteur(t.texte));
    h.forEach((x, i) => expect(x, `cran ${i}`).toBe((h[0] + 7 * i) % 12));
    expect((h[11] + 7) % 12).toBe(h[0]);
    expect(new Set(h).size).toBe(12);
  });

  test('chaque mineure est la relative de la majeure placée au même angle (une tierce mineure plus bas : − 3 demi-tons) @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'aides');
    const l = await lireCercle(page);
    const maj = parAngle(l, 'cof-major'), min = parAngle(l, 'cof-minor');
    expect(min.map((t) => t.angle)).toEqual(maj.map((t) => t.angle));
    expect(min.map((t) => t.texte)).toEqual(MINEURES);
    min.forEach((t, i) => expect(hauteur(t.texte.replace(/m$/, '')), `${t.texte} relative de ${maj[i].texte}`).toBe((hauteur(maj[i].texte) + 9) % 12));
  });

  test('l\'armure : de 0 en haut à 6 dièses en bas côté droit, 5 à 1 bémols côté gauche, au même angle que sa tonalité @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'aides');
    const l = await lireCercle(page);
    const acc = parAngle(l, 'cof-acc');
    expect(acc.map((t) => t.angle)).toEqual(parAngle(l, 'cof-major').map((t) => t.angle));
    expect(acc.map((t) => t.texte)).toEqual(ARMURES);
  });

  test('l\'armure annoncée correspond à la gamme majeure écrite par l\'outil Gammes (nombre de dièses ou de bémols) @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'aides');
    const l = await lireCercle(page);
    const maj = parAngle(l, 'cof-major'), acc = parAngle(l, 'cof-acc');
    await page.keyboard.press('Escape');
    await expect(aides(page)).toBeHidden();
    await ouvrirOutil(page, 'gammes');
    for (let i = 0; i < 12; i++) {
      await regler(page, { tonique: hauteur(maj[i].texte), gamme: 'Majeur' });
      const { titre, notes } = await lireResume(page);
      expect(titre).toBe(`${maj[i].texte} Majeur`);
      const dieses = notes.filter((n) => n.includes('♯')).length, bemols = notes.filter((n) => n.includes('♭')).length;
      expect(dieses === 0 && bemols === 0 ? '0' : dieses ? `${dieses}♯` : `${bemols}♭`, `armure de ${maj[i].texte}`).toBe(acc[i].texte);
    }
  });

  test('les trois couronnes sont concentriques : majeure dehors, mineure au milieu, armure au centre', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'aides');
    const l = await lireCercle(page);
    const moy = (c: string) => { const r = l.filter((t) => t.classe.includes(c)).map((t) => t.rayon); return r.reduce((a, b) => a + b, 0) / r.length; };
    expect(moy('cof-major')).toBeGreaterThan(moy('cof-minor'));
    expect(moy('cof-minor')).toBeGreaterThan(moy('cof-acc'));
  });

  test('la figure tient dans la fenêtre sans défilement horizontal', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'aides');
    const r = await aides(page).evaluate((e) => ({ s: e.scrollWidth, c: e.clientWidth }));
    expect(r.s).toBeLessThanOrEqual(r.c + 1);
    const svg = (await aides(page).locator('.circle-of-fifths').boundingBox())!;
    expect(svg.width).toBeGreaterThan(200);
  });
});
