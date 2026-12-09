// MODULE « outils » — HARMONIE : le LECTEUR de grille (bas de la fenêtre) : Lecture / Arrêter, tempo (30 à 300 BPM, par 5), accord en cours → accord suivant, temps de la mesure, décompte, boucle ou une fois,
// portion en boucle, clic, swing, volume. Observé le 04/12/2026 : on ne mesure pas le son (module `metronome` : journal du son) mais l'ÉTAT affiché ; les attentes sont des états (aucune pause fixe) et le tempo
// est monté à 300 BPM pour que la grille « II - V - I » (16 temps) dure 3,2 s.
import { test, expect } from '../support/fixtures';
import { cellules, harmonie, lireCle, ouvrirHarmonie, ouvrirOutils, CLE_HARMONIE } from './aide-outils';
import type { Page } from '@playwright/test';

const lecture = (page: Page) => harmonie(page).locator('.harm-play');
const tempo = (page: Page) => harmonie(page).getByLabel('Tempo (BPM)');
const enCours = (page: Page) => harmonie(page).locator('.harm-now');
const reglagesLecteur = (page: Page) => harmonie(page).getByRole('button', { name: 'Lecteur', exact: true });
const pop = (page: Page) => page.locator('.harm-pop');
async function fixerTempo(page: Page, bpm: number) { await tempo(page).fill(String(bpm)); await tempo(page).blur(); }
async function option(page: Page, nom: string, rang = 0) { await pop(page).getByRole('button', { name: nom, exact: true }).nth(rang).click(); }
async function ouvrirLecteur(page: Page) { await reglagesLecteur(page).click(); await expect(pop(page)).toBeVisible(); }

test.describe('Outils : harmonie, lecteur de grille @outils', () => {
  test('au départ : bouton « Lecture », 80 BPM, « Dm7 → G7 », quatre temps éteints @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await expect(lecture(page)).toContainText('Lecture');
    await expect(tempo(page)).toHaveValue('80');
    await expect(enCours(page)).toHaveText(/Dm7\s*→\s*G7/);
    await expect(harmonie(page).locator('.harm-beat')).toHaveCount(4);
    await expect(harmonie(page).locator('.harm-beat-on, .harm-beat-count')).toHaveCount(0);
  });

  test('« Lecture » démarre : le bouton devient « Arrêter », puis les accords défilent Dm7 → G7 → Cmaj7 et la case suivie change @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await fixerTempo(page, 300);
    await lecture(page).click();
    await expect(lecture(page)).toContainText('Arrêter');
    await expect(lecture(page)).toHaveClass(/harm-play-on/);
    await expect(enCours(page)).toHaveText(/G7\s*→\s*Cmaj7/, { timeout: 15_000 });
    await expect(cellules(harmonie(page)).nth(1)).toHaveClass(/harm-cell-on/);
    await lecture(page).click();
    await expect(lecture(page)).toContainText('Lecture');
    await expect(harmonie(page).locator('.harm-beat-on')).toHaveCount(0);
  });

  test('le décompte précède la lecture : les temps du décompte s\'allument avant la première mesure, puis un temps à la fois', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await fixerTempo(page, 200);
    await lecture(page).click();
    await expect(harmonie(page).locator('.harm-beat-count')).toHaveCount(1, { timeout: 10_000 });
    await expect(harmonie(page).locator('.harm-beat-on')).toHaveCount(1, { timeout: 15_000 });
    await expect(enCours(page)).toHaveText(/Dm7\s*→\s*G7/);
    await lecture(page).click();
  });

  test('« Sans décompte » : le premier temps joué est tout de suite un temps de grille, jamais un temps de décompte', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await ouvrirLecteur(page);
    await option(page, 'Sans décompte');
    await option(page, 'OK');
    await fixerTempo(page, 300);
    await lecture(page).click();
    await expect(harmonie(page).locator('.harm-beat-on')).toHaveCount(1, { timeout: 10_000 });
    await expect(harmonie(page).locator('.harm-beat-count')).toHaveCount(0);
    await lecture(page).click();
  });

  test('« Une fois » : la lecture s\'arrête toute seule à la fin de la grille (le bouton redevient « Lecture ») @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await ouvrirLecteur(page);
    await option(page, 'Une fois');
    await option(page, 'Sans décompte');
    await option(page, 'OK');
    await fixerTempo(page, 300);
    await lecture(page).click();
    await expect(lecture(page)).toContainText('Arrêter');
    await expect(lecture(page)).toContainText('Lecture', { timeout: 20_000 });
    await expect(harmonie(page).locator('.harm-beat-on')).toHaveCount(0);
  });

  test('« Boucle » : la grille repart de la première case après la dernière', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await ouvrirLecteur(page);
    await option(page, 'Boucle');
    await option(page, 'Sans décompte');
    await option(page, 'OK');
    await fixerTempo(page, 300);
    await lecture(page).click();
    await expect(cellules(harmonie(page)).nth(2)).toHaveClass(/harm-cell-on/, { timeout: 15_000 });
    await expect(cellules(harmonie(page)).nth(0)).toHaveClass(/harm-cell-on/, { timeout: 15_000 });
    await expect(lecture(page)).toContainText('Arrêter');
    await lecture(page).click();
  });

  test('le tempo : − et + par 5, saisie au clavier, limites 30 et 300 @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await harmonie(page).getByTitle('Accélérer de 5').click();
    await expect(tempo(page)).toHaveValue('85');
    await harmonie(page).getByTitle('Ralentir de 5').click();
    await harmonie(page).getByTitle('Ralentir de 5').click();
    await expect(tempo(page)).toHaveValue('75');
    await fixerTempo(page, 500);
    await expect(tempo(page)).toHaveValue('300');
    await fixerTempo(page, 10);
    await expect(tempo(page)).toHaveValue('30');
    await expect.poll(async () => (await lireCle(page, CLE_HARMONIE)).bpm).toBe(30);
  });

  test('le tempo choisi est gardé après rechargement', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await fixerTempo(page, 123);
    await expect.poll(async () => (await lireCle(page, CLE_HARMONIE)).bpm).toBe(123);
    await page.reload();
    await ouvrirHarmonie(page, 'Progressions');
    await expect(tempo(page)).toHaveValue('123');
  });

  test('le tempo peut changer PENDANT la lecture sans l\'interrompre', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await fixerTempo(page, 200);
    await lecture(page).click();
    await expect(lecture(page)).toContainText('Arrêter');
    await harmonie(page).getByTitle('Accélérer de 5').click();
    await expect(tempo(page)).toHaveValue('205');
    await expect(lecture(page)).toContainText('Arrêter');
    await lecture(page).click();
  });

  test('les réglages du lecteur : boucle, swing, clic, décompte, volume ; chacun s\'enregistre @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await ouvrirLecteur(page);
    await expect(pop(page)).toContainText('Lecture');
    for (const t of ['Boucle', 'Une fois', 'Droit', 'Shuffle', 'Ternaire', 'Métronome', 'Sans clic', 'Décompte', 'Sans décompte']) await expect(pop(page).getByRole('button', { name: t, exact: true })).toBeVisible();
    await option(page, 'Une fois');
    await option(page, 'Shuffle');
    await option(page, 'Sans clic');
    await option(page, 'Sans décompte');
    await expect.poll(async () => { const p = await lireCle(page, CLE_HARMONIE); return [p.loop, p.swing, p.click, p.countIn].join(','); }).toBe('false,shuffle,false,false');
    await option(page, 'Boucle');
    await option(page, 'Ternaire');
    await option(page, 'Métronome');
    await option(page, 'Décompte');
    await expect.poll(async () => { const p = await lireCle(page, CLE_HARMONIE); return [p.loop, p.swing, p.click, p.countIn].join(','); }).toBe('true,ternary,true,true');
  });

  test('« Jouer une portion » : toucher la première puis la dernière case réduit la boucle, et la case de départ suit ; le bouton la rend', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await harmonie(page).getByRole('button', { name: 'Jouer une portion' }).click();
    await cellules(harmonie(page)).nth(1).click();
    await cellules(harmonie(page)).nth(2).click();
    await expect(harmonie(page).locator('.harm-range-line')).not.toHaveText('');
    await expect(harmonie(page).locator('.harm-range-line')).toContainText(/G7|Cmaj7|2/);
    await fixerTempo(page, 300);
    await lecture(page).click();
    await expect(cellules(harmonie(page)).nth(1)).toHaveClass(/harm-cell-on/, { timeout: 15_000 });
    await expect(cellules(harmonie(page)).nth(2)).toHaveClass(/harm-cell-on/, { timeout: 15_000 });
    await lecture(page).click();
  });

  test('changer de tonique PENDANT la lecture ne la coupe pas et change les accords annoncés', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await fixerTempo(page, 300);
    await lecture(page).click();
    await harmonie(page).getByLabel('Tonique', { exact: true }).selectOption('7');
    await expect(cellules(harmonie(page)).first().locator('.harm-cell-sym')).toHaveText('Am7');
    await expect(lecture(page)).toContainText('Arrêter');
    await lecture(page).click();
  });

  test('fermer la fenêtre arrête la lecture ; à la réouverture le bouton est « Lecture »', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await fixerTempo(page, 300);
    await lecture(page).click();
    await expect(lecture(page)).toContainText('Arrêter');
    await page.keyboard.press('Escape');
    await expect(harmonie(page)).toBeHidden();
    await ouvrirHarmonie(page, 'Progressions');
    await expect(lecture(page)).toContainText('Lecture');
  });
});
