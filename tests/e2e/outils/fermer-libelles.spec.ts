// MODULE « outils » — FERMER AU MÊME ENDROIT ET LIBELLÉS (v302) : une croix en haut à droite de chaque fenêtre, toujours en vue ; le menu « Outils » avec des noms sur ordinateur aussi ;
// une corbeille (et non un ✕) pour supprimer une session ; « Image », « Fichiers », « Aucun » à la place de « Coller », « PJ », « None » ; titres lisibles en thème clair ;
// le nom du chapitre écrit une seule fois ; le chrono libre et le lecteur audio épinglé ne prennent pas une ligne de plus.
import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import { auTelephone, bibliothequeType, ouvrirChapitre } from '../bibliotheque/aide-bibliotheque';
import { etatSession, ligneSession, ongletListe, ouvrirSessions } from '../session/aide-session';
import * as A from '../audio/aide-audio';

const ouvrirPar = (page: Page, id: string) => page.evaluate((i) => document.getElementById(i)!.click(), id);   // le même chemin que les entrées des menus « Outils » et « ⋯ »
const croix = (f: Locator) => f.getByRole('button', { name: 'Fermer', exact: true });
/** La croix est dans le coin haut droit de la fenêtre, et rien d'autre ne se trouve dessous. */
async function verifierCroix(page: Page, f: Locator, nom: string) {
  await expect(croix(f), `${nom} : une seule croix`).toHaveCount(1);
  await expect(croix(f)).toHaveText('✕');
  await expect.poll(async () => { const b = (await croix(f).boundingBox())!, q = (await f.boundingBox())!; return q.x + q.width - b.x - b.width < 30 && b.y - q.y < 60; }, { message: `${nom} : coin haut droit` }).toBe(true);
  const t = (await croix(f).boundingBox())!;
  expect(Math.min(t.width, t.height), `${nom} : taille de la croix`).toBeGreaterThanOrEqual(auTelephone(page) ? 36 : 28);
  expect(await croix(f).evaluate((b) => { const r = b.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b; }), `${nom} : rien par-dessus`).toBe(true);
  const dessous = await f.evaluate((e) => { const x = [...e.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'Fermer')!, r = x.getBoundingClientRect();
    return [...e.querySelectorAll('button, input, select')].filter((o) => o !== x && (o as HTMLElement).checkVisibility()).filter((o) => { const q = o.getBoundingClientRect(); return q.width > 0 && q.left < r.right - 1 && q.right > r.left + 1 && q.top < r.bottom - 1 && q.bottom > r.top + 1; }).map((o) => o.className); });
  expect(dessous, `${nom} : aucune commande recouverte`).toEqual([]);
}

test.describe('Fermer toujours au même endroit @outils', () => {
  test('chaque fenêtre a sa croix en haut à droite, et la croix ferme @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ etat: bibliothequeType() });
    for (const [id, fen] of [['aides-btn', '.aides-panel'], ['scales-btn', '.scales-panel'], ['trash-btn', '.trash-panel'], ['metronome-btn', '.metronome-panel'], ['settings-btn', '.settings-panel']]) {
      await ouvrirPar(page, id);
      await expect(page.locator(fen)).toBeVisible();
      await verifierCroix(page, page.locator(fen), fen);
      await croix(page.locator(fen)).click();
      await expect(page.locator(fen)).toHaveCount(0);
    }
  });

  test('la croix reste en vue quand le contenu défile jusqu\'en bas (Paramètres, écran bas) @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: bibliothequeType() });
    await page.setViewportSize({ width: page.viewportSize()!.width, height: 420 });
    await ouvrirPar(page, 'settings-btn');
    const f = page.locator('.settings-panel');
    await expect(f).toBeVisible();
    await f.evaluate((e) => { for (const n of [e, ...e.querySelectorAll('*')]) n.scrollTop = 99999; });
    await expect(croix(f)).toBeInViewport({ ratio: 1 });
    await croix(f).click();
    await expect(f).toHaveCount(0);
  });
});

test.describe('Barre du haut @outils', () => {
  test('ordinateur : « Outils » ouvre un menu avec les noms des cinq outils ; les icônes sans texte ont disparu @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ etat: bibliothequeType() });
    const outils = page.getByRole('button', { name: 'Outils de musique' });
    await expect(outils).toContainText('Outils');
    for (const id of ['#aides-btn', '#scales-btn', '#harmony-btn', '#rec-btn', '#audio-btn']) await expect(page.locator(id)).toBeHidden();
    for (const [nom, fen] of [['Gammes et arpèges', '.scales-panel'], ['Harmonie', '.harmony-panel'], ['Aides (cercle des quintes…)', '.aides-panel'], ['Enregistreur', '.recorder-panel'], ['Lecteur audio', '.audio-panel']]) {
      await outils.click();
      await expect(page.getByRole('menuitem')).toHaveCount(5);
      await page.getByRole('menuitem', { name: nom, exact: true }).click();
      await expect(page.locator(fen)).toBeVisible();
      if (fen === '.recorder-panel') await page.getByRole('button', { name: 'Fermer l\'enregistreur' }).click();   // fenêtres flottantes : Échap ne les ferme pas, elles accompagnent le travail
      else if (fen === '.audio-panel') await page.getByRole('button', { name: 'Fermer le lecteur' }).click();
      else await page.keyboard.press('Escape');
      await expect(page.locator(fen)).toHaveCount(0);
    }
  });

  for (const largeur of [1280, 1366, 1440]) {
    test(`lancer « Libre » à ${largeur} px ne décale pas la page @ordinateur @libre`, async ({ page, ouvrirAppli }) => {
      await page.setViewportSize({ width: largeur, height: 800 });
      await ouvrirAppli({ etat: bibliothequeType() });
      const haut = () => page.locator('.top-bar').evaluate((b) => b.getBoundingClientRect().height);
      const avant = await haut();
      await page.locator('#free-btn').click();
      await expect(page.locator('#free-bar')).toBeVisible();
      await expect.poll(haut).toBe(avant);
      await expect(page.locator('#free-btn')).toBeInViewport({ ratio: 1 });
      await page.getByRole('button', { name: 'Arrêter l\'entraînement libre' }).click();
      await expect.poll(haut).toBe(avant);
    });
  }

  test('au téléphone, le chrono libre se met sur la ligne de l\'espace sans décaler la page ; « ＋ » et « ✎ » reviennent à l\'arrêt @critique @mobile @libre', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: bibliothequeType() });
    const haut = () => page.locator('.top-bar').evaluate((b) => b.getBoundingClientRect().height);
    const avant = await haut(), ajout = page.getByRole('button', { name: 'Ajouter un espace' });
    await expect(ajout).toBeVisible();
    await page.locator('#free-btn').click();
    const barre = page.locator('#free-bar');
    await expect(barre).toBeVisible();
    await expect(ajout).toBeHidden();
    expect(await haut()).toBe(avant);
    const b = (await barre.boundingBox())!, e = (await page.getByRole('combobox', { name: 'Espace' }).boundingBox())!;
    expect(Math.abs(b.y + b.height / 2 - e.y - e.height / 2), 'même ligne que l\'espace').toBeLessThan(6);
    expect(e.width, 'le nom de l\'espace garde de la place').toBeGreaterThanOrEqual(80);
    await page.getByRole('button', { name: 'Arrêter l\'entraînement libre' }).click();
    await expect(ajout).toBeVisible();
  });

  test('lecteur audio épinglé : une seule ligne à 1 280 px @audio @critique @ordinateur', async ({ page, ouvrirAppli, baseURL }) => {
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!);
    await A.boite(page).getByRole('button', { name: /^Épingler/ }).click();
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(A.barre(page)).toBeVisible();
    const lignes = () => A.barre(page).evaluate((b) => { const m = [...b.querySelectorAll('.audio-title, .audio-transport, .audio-time, .audio-ctl, .audio-actions')].map((e) => { const r = e.getBoundingClientRect(); return r.y + r.height / 2; }); return Math.max(...m) - Math.min(...m); });
    await expect.poll(lignes, { message: 'tous les groupes sur la même ligne' }).toBeLessThan(8);
    for (const i of [0, 1, 2]) expect((await A.barre(page).locator('input[type=range]').nth(i).boundingBox())!.width, `jauge ${i}`).toBeGreaterThanOrEqual(120);
  });
});

test.describe('Libellés et lisibilité @outils', () => {
  test('thème clair : « Exercices », « Morceaux » et « ＋ Note » ont un contraste d\'au moins 4,5 @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ etat: bibliothequeType() });
    await ouvrirChapitre(page, 'Technique');
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
    const contraste = (sel: string) => page.locator(sel).first().evaluate((e) => {
      const cv = document.createElement('canvas'); cv.width = cv.height = 1; const x = cv.getContext('2d', { willReadFrequently: true })!;
      const px = (c: string) => { x.clearRect(0, 0, 1, 1); x.fillStyle = c; x.fillRect(0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
      const sur = (f: number[], b: number[]) => [0, 1, 2].map((i) => f[i] * f[3] + b[i] * (1 - f[3]));
      const lum = (c: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
      let fond = [255, 255, 255], op = 1; const l: Element[] = []; for (let n: Element | null = e; n; n = n.parentElement) l.unshift(n);
      for (const n of l) { const s = getComputedStyle(n); fond = sur(px(s.backgroundColor), fond); op *= Number(s.opacity); }
      const t = px(getComputedStyle(e).color); t[3] *= op; const a = lum(sur(t, fond)), b = lum(fond); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
    await expect.poll(() => contraste('.tz-ex .tz-label')).toBeGreaterThanOrEqual(4.5);
    // la couleur des Morceaux vient de la même variable ; le chapitre de morceaux n'existe pas toujours
    expect(await page.evaluate(() => { const d = document.createElement('div'); d.className = 'tree-zone tz-songs'; document.body.appendChild(d); const v = [getComputedStyle(d).getPropertyValue('--zt').trim(), getComputedStyle(document.documentElement).getPropertyValue('--text-dim').trim()]; d.remove(); return v[0] === v[1]; })).toBe(true);
    await expect.poll(() => contraste('.folder-note-add')).toBeGreaterThanOrEqual(4.5);
  });

  test('au premier niveau, le nom du chapitre n\'est écrit qu\'une fois ; dans un sous-dossier, le fil d\'Ariane revient @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ etat: bibliothequeType() });
    await ouvrirChapitre(page, 'Technique');
    await expect(page.locator('#content-heading h2')).toHaveText('Technique');
    await expect(page.locator('#breadcrumb')).toBeHidden();
    await page.locator('#folder-container .folder-row').first().click();
    await expect(page.locator('#breadcrumb')).toBeVisible();
    await page.locator('#breadcrumb .crumb').first().click();
    await expect(page.locator('#content-heading h2')).toHaveText('Technique');
  });

  test('liste des sessions : supprimer est une corbeille @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ etat: etatSession(['Alpha'], [{ nom: 'Grille', exercices: [['Alpha', 6]] }]) });
    await ouvrirSessions(page);
    const b = ligneSession(page, 'Grille').getByRole('button', { name: 'Supprimer cette session' });
    await expect(b.locator('svg')).toBeVisible();
    await expect(b).not.toContainText('✕');
    await expect(ongletListe(page, /^Tout/)).toBeVisible();
  });
});
