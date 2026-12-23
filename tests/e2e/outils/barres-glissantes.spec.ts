// MODULE « outils » — BARRES GLISSANTES (`input[type=range]`) PARTOUT : métronome (flottant, épinglé, volet étroit), lecteur audio (flottant, épinglé), lecteur YouTube (fiche), volume du piano (Harmonie),
// volume de « Modifier le son ». Demande de l'utilisateur (22/12/2026) : « la barre de volume au-dessus du métronome est parfois trop petite ». Cause trouvée : au volet épinglé étroit (300 px, le minimum) la barre
// du métronome se réduisait à 86 px ; et les poignées n'avaient pas la même taille d'une barre à l'autre (14 à 20 px, 16 px au métronome, natif au piano).
// Mesures faites sur ce que le navigateur AFFICHE : largeur et hauteur de la zone de prise, diamètre de la poignée (lu sur une capture : les pixels presque blancs, la poignée de TrainHub étant blanche ; celle des vidéos
// a un anneau coloré de 4 px, donc un cœur blanc plus petit), et « rien au-dessus » (le point central de la barre appartient bien à la barre). Seuils : zone ≥ 28 px et poignée de 14 à 20 px à la souris, zone ≥ 36 et poignée de 20 à 26 px au doigt
// (écran tactile ou ≤ 700 px de large), largeur ≥ 120 px. Métronome : sa rangée du haut grossit avec le volet jusqu'à 1,4 fois (voir fitPanelContentZoom), d'où un maximum relevé de 40 % (zoomMax). La poignée a aussi un MAXIMUM : un clic sur elle ne déplace rien, une grosse poignée interdit les petits retours en arrière (demande du 22/12/2026) ; les barres de temps ont un essai de clic derrière la poignée. Un garde-fou compte les barres créées par script.js : une nouvelle barre doit être ajoutée ici (ou à la liste des exemptions, avec sa raison).
// Haut-parleur « couper / rétablir » : métronome et lecteur audio l'avaient déjà (testés dans leurs modules) ; v298 l'ajoute aux vidéos et au piano.
import fs from 'fs';
import path from 'path';
import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import * as M from '../metronome/aide-metronome';
import * as A from '../audio/aide-audio';
import * as V from '../video/aide-video';
import { harmonie, lireCle, ouvrirHarmonie, ouvrirOutils, CLE_HARMONIE } from './aide-outils';

const tactile = (page: Page) => page.evaluate(() => matchMedia('(pointer: coarse), (max-width: 700px)').matches);

/** Diamètre (px CSS) de la plus grande zone presque blanche d'une capture de la barre : la poignée. */
async function diametrePoignee(page: Page, barre: Locator): Promise<number> {
  const png = (await barre.screenshot({ scale: 'css', animations: 'disabled' })).toString('base64');
  return page.evaluate(async (b64) => {
    const bin = atob(b64), octets = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) octets[i] = bin.charCodeAt(i);
    const bmp = await createImageBitmap(new Blob([octets], { type: 'image/png' }));
    const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
    const g = c.getContext('2d')!; g.drawImage(bmp, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let meilleur = 0;
    for (let x = 0; x < c.width; x++) {
      let haut = -1, bas = -1;
      for (let y = 0; y < c.height; y++) {
        const i = (y * c.width + x) * 4;
        if (d[i + 3] === 255 && d[i] >= 225 && d[i + 1] >= 225 && d[i + 2] >= 225) { if (haut < 0) haut = y; bas = y; }
      }
      if (haut >= 0) meilleur = Math.max(meilleur, bas - haut + 1);
    }
    return meilleur;
  }, png);
}

type Options = { anneau?: boolean; largeurMin?: number; temps?: boolean; zoomMax?: number };
/** Vérifie une barre : largeur, zone de prise, poignée, rien par-dessus. Les messages disent laquelle et à quelle mesure. */
async function verifier(page: Page, barre: Locator, nom: string, { anneau = false, largeurMin = 120, temps = false, zoomMax = 1 }: Options = {}) {
  await barre.scrollIntoViewIfNeeded();
  await expect(barre, `${nom} : visible`).toBeVisible();
  const doigt = await tactile(page);
  const boite = (await barre.boundingBox())!;
  expect(boite.width, `${nom} : largeur (${Math.round(boite.width)} px)`).toBeGreaterThanOrEqual(largeurMin);
  expect(boite.height, `${nom} : zone de prise (${Math.round(boite.height)} px)`).toBeGreaterThanOrEqual(doigt ? 36 : 28);
  // une barre désactivée est grisée (poignée peu visible) : seule sa taille compte (volume des vidéos sur iPhone / iPad, où il dépend de l'appareil)
  const poignee = (await barre.isDisabled()) ? -1 : await diametrePoignee(page, barre);
  // anneau (vidéos) : la poignée mesure 2 px de plus mais son cœur blanc perd 2 × 3 px d'anneau
  const min = doigt ? (anneau ? 14 : 20) : (anneau ? 8 : 14), max = Math.round((doigt ? 26 : 20) * zoomMax);
  if (poignee >= 0) {
    expect(poignee, `${nom} : poignée (${poignee} px, au moins ${min})`).toBeGreaterThanOrEqual(min);
    expect(poignee, `${nom} : poignée (${poignee} px, au plus ${max} : trop grosse, elle masque les petits déplacements)`).toBeLessThanOrEqual(max);
  }
  if (temps && poignee >= 0) {
    // barre de temps à mi-course (la poignée est alors au centre exact) : un clic à 11 px (souris) ou 14 px (doigt) à gauche de son centre est HORS poignée et doit reculer
    await barre.evaluate((el: HTMLInputElement) => { el.value = String((parseFloat(el.min || '0') + parseFloat(el.max || '100')) / 2); });
    const avant = await barre.inputValue();
    await barre.click({ position: { x: boite.width / 2 - (doigt ? 14 : 11), y: boite.height / 2 } });
    expect(parseFloat(await barre.inputValue()), `${nom} : un clic juste derrière la poignée recule la barre`).toBeLessThan(parseFloat(avant));
  }
  const libre = await barre.evaluate((el) => { const r = el.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === el; });
  expect(libre, `${nom} : rien par-dessus la barre`).toBe(true);
  return { largeur: boite.width, hauteur: boite.height, poignee };
}

/** La barre de volume du métronome : en ligne sur ordinateur, dans la ligne dépliée par le bouton « Volume » au téléphone. */
async function barreMetro(page: Page) {
  if (await M.boutonVolume(page).isVisible()) {
    if (!(await M.metro(page).locator('.metro-volume-expanded-row').count())) await M.boutonVolume(page).click();
    return M.metro(page).locator('input.metro-volume-slider');
  }
  return M.curseurVolume(page);
}

test.describe('Barres glissantes : taille de la barre, de la zone de prise et de la poignée @barres', () => {
  test('garde-fou : chaque barre créée par script.js est couverte par ce fichier @critique', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'script.js'), 'utf8');
    const trouvees = (src.match(/\.type = "range"/g) || []).length;
    // lecteur audio : position, volume, vitesse (3) · métronome : volume en ligne et volume du bouton (2) · piano (1) · modifier le son / enregistreur (1) · vidéos : une fonction pour trois barres (1)
    expect(trouvees, 'nombre de « .type = "range" » dans script.js : une barre de plus ? l\'ajouter à ce fichier').toBe(8);
  });

  for (const taille of ['small', 'medium', 'large']) {
    test(`métronome flottant, taille « ${taille} » : la barre de volume est assez large, haute, et sa poignée assez grosse @critique`, async ({ page, ouvrirAppli }) => {
      await ouvrirAppli({ accueil: 'jamais', etat: M.etatMetro(['Gamme'], { appearance: { metronomeSize: taille } }) });
      await M.ouvrir(page);
      await M.attendreImmobile(M.metro(page));
      await verifier(page, await barreMetro(page), `métronome ${taille}`, { largeurMin: 140, zoomMax: 1.4 });
    });
  }

  test('métronome épinglé, volet réduit à sa largeur minimale (300 px) : le volume passe sur sa ligne au lieu de se réduire à un trait @ordinateur @critique', async ({ page, ouvrirAppli }) => {
    test.skip((page.viewportSize()?.width ?? 0) < 1100, 'sous 1 100 px le volet est en bas, sa largeur n\'est pas réglable');
    await M.ouvrirMetro(ouvrirAppli, ['Gamme'], { reglages: { ...M.DEJA_EPINGLE, 'trainhub.metroDockSize.v1': JSON.stringify({ w: 300, h: 700 }) } });
    await M.boutonMetronome(page).click();
    await expect(M.volet(page)).toBeVisible();
    await M.attendreImmobile(M.volet(page));
    expect((await M.volet(page).boundingBox())!.width).toBeCloseTo(300, -1);
    await verifier(page, M.curseurVolume(page), 'métronome, volet de 300 px', { largeurMin: 140, zoomMax: 1.4 });
  });

  test('métronome épinglé à sa largeur d\'origine : même exigence', async ({ page, ouvrirAppli }) => {
    await M.ouvrirMetro(ouvrirAppli, ['Gamme'], { reglages: M.DEJA_EPINGLE });
    await M.ouvrirEpingle(page);
    await verifier(page, await barreMetro(page), 'métronome épinglé', { largeurMin: 140, zoomMax: 1.4 });
  });

  test('lecteur audio flottant puis épinglé : position, volume et vitesse @audio @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!);
    const barres = A.boite(page).locator('input[type=range]');
    await expect(barres).toHaveCount(3);
    for (const [i, nom] of ['position', 'volume', 'vitesse'].entries()) await verifier(page, barres.nth(i), `lecteur audio flottant, ${nom}`, { temps: i === 0 });
    await A.boite(page).getByRole('button', { name: /^Épingler/ }).click();
    await expect(A.barre(page)).toBeVisible();
    for (const [i, nom] of ['position', 'volume', 'vitesse'].entries()) await verifier(page, A.barre(page).locator('input[type=range]').nth(i), `lecteur audio épinglé, ${nom}`, { temps: i === 0 });
  });

  test('vidéo YouTube : temps, volume et vitesse @video @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    const c = V.carte(page);
    await expect(V.barreTemps(c)).toBeEnabled();
    await V.reglerJoueur(page, V.ID, { time: 100 });   // mi-course (3:20 au total) : la barre suit le lecteur, qui la réécrit 4 fois par seconde
    await expect(V.barreTemps(c)).toHaveValue('500');
    await verifier(page, V.barreTemps(c), 'vidéo, temps', { anneau: true, largeurMin: 100, temps: true });
    await verifier(page, V.barreVolume(c), 'vidéo, volume', { anneau: true, largeurMin: 100 });
    await verifier(page, V.barreVitesse(c), 'vidéo, vitesse', { anneau: true, largeurMin: 100 });
  });

  test('piano (Harmonie › réglages du lecteur) : volume du piano', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await harmonie(page).getByTitle(/^Réglages du lecteur/).click();
    await verifier(page, page.locator('.harm-pop input.harm-vol'), 'piano, volume');
  });

  test('« Modifier le son » : volume de l\'enregistrement (dB) @audio', async ({ page, ouvrirAppli, browserName }) => {
    A.sansBlobIndexedDB(test, browserName);
    await A.ouvrirLecteurAvecFichier(page, ouvrirAppli);
    const ed = await A.ouvrirEditeur(page);
    await verifier(page, ed.locator('input.rec-wave-vrange'), 'modifier le son, volume');
  });
});

test.describe('Barres de volume : le haut-parleur coupe le son d\'un coup @barres', () => {
  test('vidéo YouTube : un clic coupe, un second rétablit le niveau d\'avant @video @critique', async ({ page, ouvrirAppli, baseURL }, info) => {
    test.skip(/iphone/.test(info.project.name) || /iPad/.test(info.project.name) || info.project.name === 'tablette', 'iOS / iPadOS : le volume dépend de l\'appareil, pas de bouton haut-parleur');
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [V.WATCH()], { volume: 70 });
    await V.lecteurPret(page);
    const c = V.carte(page);
    const hp = c.getByRole('button', { name: 'Couper ou rétablir le son de la vidéo' });
    await expect(hp).toBeEnabled();
    await expect(hp).toHaveAttribute('aria-pressed', 'false');
    await expect(V.valeurVolume(c)).toHaveText('70 %');
    await hp.click();
    await expect.poll(async () => (await V.joueur(page))!.muted).toBe(true);
    await expect(V.valeurVolume(c)).toHaveText('0 %');
    await expect(hp).toHaveAttribute('aria-pressed', 'true');
    await hp.click();
    await expect.poll(async () => (await V.joueur(page))!.muted).toBe(false);
    await expect(V.valeurVolume(c)).toHaveText('70 %');
    await expect(hp).toHaveAttribute('aria-pressed', 'false');
    expect((await V.joueur(page))!.volume).toBe(70);
  });

  test('vidéo YouTube : volume à 0 sans mute, le haut-parleur remonte à 60 %', async ({ page, ouvrirAppli, baseURL }, info) => {
    test.skip(/iphone/.test(info.project.name) || info.project.name === 'tablette', 'iOS / iPadOS : pas de haut-parleur');
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [V.WATCH()], { volume: 0 });
    await V.lecteurPret(page);
    const c = V.carte(page);
    const hp = c.getByRole('button', { name: 'Couper ou rétablir le son de la vidéo' });
    await expect(hp).toHaveAttribute('aria-pressed', 'true');
    await hp.click();
    await expect(V.valeurVolume(c)).toHaveText('60 %');
    expect((await V.joueur(page))!.muted).toBe(false);
  });

  test('piano : un clic sur le haut-parleur met le volume à 0, un second le rétablit (réglage retenu)', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli, { [CLE_HARMONIE]: { volume: 0.4 } });
    await ouvrirHarmonie(page, 'Progressions');
    await harmonie(page).getByTitle(/^Réglages du lecteur/).click();
    const hp = page.locator('.harm-pop').getByRole('button', { name: 'Couper ou rétablir le son du piano' });
    const barre = page.locator('.harm-pop input.harm-vol');
    await expect(barre).toHaveValue('0.4');
    await expect(hp).toHaveAttribute('aria-pressed', 'false');
    await hp.click();
    await expect(barre).toHaveValue('0');
    await expect(hp).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => (await lireCle(page, CLE_HARMONIE)).volume).toBe(0);
    await hp.click();
    await expect(barre).toHaveValue('0.4');
    await expect.poll(async () => (await lireCle(page, CLE_HARMONIE)).volume).toBe(0.4);
    // glisser la barre rétablit aussi le son : l'icône n'est plus barrée
    await hp.click();
    await barre.fill('0.7');
    await expect(hp).toHaveAttribute('aria-pressed', 'false');
  });
});
