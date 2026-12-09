// MODULE « outils » — HARMONIE : la fenêtre « Affichage » (repères, étiquettes, cases, reste de la gamme, légende, CAGED, extensions, chiffrage, fonctions, harmonie avancée). Observé le 04/12/2026 :
// la fenêtre (`.harm-pop`) se ferme par « OK » ; les choix sont gardés dans `trainhub.harmonyPrefs.v1`. Référence de calcul : la grille « II - V - I majeur (jazz) » en Do (Dm7 → G7 → Cmaj7), basse 4 cordes.
import { test, expect } from '../support/fixtures';
import { casesAttendues, cle, choixProgression, harmonie, lireCle, lireDegres, lireManche, ouvrirHarmonie, ouvrirOutils, tailleAccords, CLE_HARMONIE } from './aide-outils';
import type { Page } from '@playwright/test';

const pop = (page: Page) => page.locator('.harm-pop');
const ouvrirAffichage = async (page: Page) => { await harmonie(page).locator('.harm-display-btn').click(); await expect(pop(page)).toBeVisible(); };
const choix = (page: Page, nom: string, rang = 0) => pop(page).getByRole('button', { name: nom, exact: true }).nth(rang);
const manche = (page: Page) => lireManche(harmonie(page).locator('.harm-side svg').first());
const roles = (m: Awaited<ReturnType<typeof manche>>) => { const r: Record<string, string[]> = {}; m.cases.forEach((c) => { const k = c.classe.replace('fretboard-note harm-tone ', '').trim(); (r[k] ||= []).push(cle(c)); }); Object.values(r).forEach((v) => v.sort()); return r; };
const DM7 = [2, 5, 9, 0], G7 = [7, 11, 2, 5], MAJEUR = [0, 2, 4, 5, 7, 9, 11];

test.describe('Outils : harmonie, fenêtre « Affichage » @outils', () => {
  test('la fenêtre propose Extensions, Diagramme et Analyse ; « OK » la ferme @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    await ouvrirAffichage(page);
    await expect(pop(page).locator('.harm-pop-sec-title')).toHaveText(['Extensions', 'Diagramme', 'Analyse']);
    await choix(page, 'OK').click();
    await expect(pop(page)).toBeHidden();
  });

  test('« Accord seul » : l\'accord en couleurs (Dm7), tout le reste de la gamme en grisé @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    const r = roles(await manche(page));
    expect(r['harm-r1']).toEqual(casesAttendues('bass4', [2]));
    expect(r['harm-r3']).toEqual(casesAttendues('bass4', [5]));
    expect(r['harm-r5']).toEqual(casesAttendues('bass4', [9]));
    expect(r['harm-r7']).toEqual(casesAttendues('bass4', [0]));
    expect(r['harm-scale']).toEqual(casesAttendues('bass4', [4, 7, 11]));
    expect(Object.keys(r).sort()).toEqual(['harm-r1', 'harm-r3', 'harm-r5', 'harm-r7', 'harm-scale']);
  });

  test('« Vers l\'accord suivant » : les notes communes avec G7 sont marquées, les notes de G7 qui manquent s\'ajoutent @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await ouvrirAffichage(page);
    await choix(page, 'Vers l\'accord suivant').click();
    const r = roles(await manche(page));
    expect(r['harm-r1 harm-common'], 'Ré (fondamentale de Dm7 et quinte de G7)').toEqual(casesAttendues('bass4', [2]));
    expect(r['harm-r3 harm-common'], 'Fa (tierce de Dm7 et septième de G7)').toEqual(casesAttendues('bass4', [5]));
    expect(r['harm-next'], 'Sol et Si : les notes de G7 absentes de Dm7').toEqual(casesAttendues('bass4', [7, 11]));
    expect(r['harm-r5']).toEqual(casesAttendues('bass4', [9]));
    expect(r['harm-r7']).toEqual(casesAttendues('bass4', [0]));
    expect(r['harm-scale']).toBeUndefined();
  });

  test('« Approches » : la cible (fondamentale de G7) et ses notes d\'approche à un demi-ton (Fa♯ et La♭)', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await ouvrirAffichage(page);
    await choix(page, 'Approches').click();
    await choix(page, 'Notes').click();
    const m = await manche(page);
    const r = roles(m);
    expect(r['harm-next harm-target']).toEqual(casesAttendues('bass4', [7]));
    expect(r['harm-app']).toEqual(casesAttendues('bass4', [6, 8]));
    expect([...new Set(m.cases.filter((c) => c.classe.includes('harm-app')).map((c) => c.etiquette))].sort()).toEqual(['A♭', 'F♯']);
  });

  test('« Étiquettes » Notes : le manche écrit D F A C au lieu de 1 ♭3 5 ♭7 ; Intervalles revient', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await ouvrirAffichage(page);
    await choix(page, 'Notes').click();
    expect([...new Set((await manche(page)).cases.map((c) => c.etiquette).filter(Boolean))].sort()).toEqual(['A', 'C', 'D', 'F']);
    await choix(page, 'Intervalles').click();
    expect([...new Set((await manche(page)).cases.map((c) => c.etiquette).filter(Boolean))].sort()).toEqual(['1', '5', '♭3', '♭7']);
    await expect.poll(async () => (await lireCle(page, CLE_HARMONIE)).labelMode).toBe('intervals');
  });

  test('« Cases affichées » 24 : le manche s\'allonge ; 12 revient', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await ouvrirAffichage(page);
    await choix(page, '24').click();
    const m = await manche(page);
    expect(m.cases.map(cle).sort()).toEqual(casesAttendues('bass4', MAJEUR, 24));
    await choix(page, '12').click();
    expect((await manche(page)).cases.map(cle).sort()).toEqual(casesAttendues('bass4', MAJEUR, 12));
  });

  test('« Reste de la gamme » Masqué : seules les quatre notes de l\'accord restent ; En grisé les rend @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await ouvrirAffichage(page);
    await choix(page, 'Masqué').click();
    expect((await manche(page)).cases.map(cle).sort()).toEqual(casesAttendues('bass4', DM7));
    await choix(page, 'En grisé').click();
    expect((await manche(page)).cases.map(cle).sort()).toEqual(casesAttendues('bass4', MAJEUR));
  });

  test('« Légende des couleurs » : Masquée la retire, Affichée la remet ; elle nomme Fondamentale, Tierce, Quinte, Septième, Reste de la gamme', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await expect(harmonie(page).locator('.harm-legend .scales-legend-item')).toHaveText(['Fondamentale', 'Tierce', 'Quinte', 'Septième', 'Reste de la gamme']);
    await ouvrirAffichage(page);
    await choix(page, 'Masquée').click();
    await expect(harmonie(page).locator('.harm-legend')).toBeHidden();
    await choix(page, 'Affichée').first().click();
    await expect(harmonie(page).locator('.harm-legend')).toBeVisible();
  });

  test('« Formes CAGED » (guitare) : la légende ajoute « Forme CAGED » et une bande marque la forme choisie (ou les cinq)', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    await harmonie(page).getByLabel('Instrument', { exact: true }).selectOption('guitar');
    await ouvrirAffichage(page);
    await expect(harmonie(page).locator('.harm-legend')).not.toContainText('CAGED');
    await choix(page, 'C', 0).click();
    await expect(harmonie(page).locator('.harm-legend')).toContainText('Forme CAGED');
    const bandes = harmonie(page).locator('.harm-side svg rect.harm-band');
    const formes = () => bandes.evaluateAll((l) => [...new Set(l.map((e) => e.getAttribute('class')!.replace('harm-band harm-band-', '')))].sort());
    await expect.poll(formes).toEqual(['C']);
    await choix(page, 'Toutes').click();
    await expect.poll(formes).toEqual(['A', 'C', 'D', 'E', 'G']);
    await choix(page, 'Non').click();
    await expect(bandes).toHaveCount(0);
    await expect(harmonie(page).locator('.harm-legend')).not.toContainText('CAGED');
  });

  test('« Chiffrage » en minuscules : ii7, iii7, vi7, et viiø7 pour le demi-diminué ; jazz le rétablit @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    await ouvrirAffichage(page);
    await choix(page, 'ii7 (minuscules)').click();
    expect((await lireDegres(harmonie(page))).map((d) => d.numeral)).toEqual(['Imaj7', 'ii7', 'iii7', 'IVmaj7', 'V7', 'vi7', 'viiø7']);
    await choix(page, 'IIm7 (jazz)').click();
    expect((await lireDegres(harmonie(page))).map((d) => d.numeral)).toEqual(['Imaj7', 'IIm7', 'IIIm7', 'IVmaj7', 'V7', 'VIm7', 'VIIm7♭5']);
  });

  test('« Fonctions (T / SD / D) » affichées : Tonique, Sous-dominante ou Dominante sous chaque accord, « — » sinon @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    await ouvrirAffichage(page);
    await choix(page, 'Affichées').click();
    const f = await harmonie(page).locator('.harm-deg').evaluateAll((l) => l.map((e) => e.lastElementChild!.textContent!.trim()));
    expect(f).toEqual(['T', 'SD', '—', 'SD', 'D', '—', 'D']);
    await expect(harmonie(page).locator('.harm-detail')).toContainText('Fonction : Tonique');
    await choix(page, 'Masquées').click();
    await expect(harmonie(page).locator('.harm-detail')).not.toContainText('Fonction');
  });

  test('« Harmonie avancée » affichée : dominantes secondaires, substitutions tritoniques, emprunts au mineur parallèle', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    await expect(harmonie(page).locator('.harm-adv')).toHaveText('');
    await ouvrirAffichage(page);
    await choix(page, 'Affichée', 1).click();
    const t = harmonie(page).locator('.harm-adv');
    await expect(t).toContainText('Dominantes secondaires');
    await expect(t).toContainText('V7/II · A7');
    await expect(t).toContainText('V7/V · D7');
    await expect(t).toContainText('Substitutions tritoniques');
    await expect(t).toContainText('SubV7/I · D♭7');
    await expect(t).toContainText('Emprunts au mineur parallèle');
    await expect(t).toContainText('IVm7 · Fm7');
    await expect(t).toContainText('♭VII7 · B♭7');
  });

  test('« Extensions » jusqu\'à 13, notes à éviter retirées : Cmaj13 Dm13 Em7(11) Fmaj13(♯11) G13 Am11 Bm7♭5(11, ♭13) @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    await tailleAccords(harmonie(page), 'Ext.').click();
    await ouvrirAffichage(page);
    await choix(page, '13').click();
    const d = await lireDegres(harmonie(page));
    expect(d.map((x) => x.symbole)).toEqual(['Cmaj13', 'Dm13', 'Em7(11)', 'Fmaj13(♯11)', 'G13', 'Am11', 'Bm7♭5(11, ♭13)']);
    expect(d[0].notes).toEqual(['C', 'E', 'G', 'B', 'D', 'A']);
    expect(d[4].notes).toEqual(['G', 'B', 'D', 'F', 'A', 'E']);
  });

  test('« Extensions » : « Gardées » remet les notes à éviter (Em7(♭9, 11, ♭13)) ; jusqu\'à 11 : Cmaj11 Dm11 G11', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    await tailleAccords(harmonie(page), 'Ext.').click();
    await ouvrirAffichage(page);
    await choix(page, '13').click();
    await choix(page, 'Gardées').click();
    expect((await lireDegres(harmonie(page)))[2]).toMatchObject({ symbole: 'Em7(♭9, 11, ♭13)', notes: ['E', 'G', 'B', 'D', 'F', 'A', 'C'] });
    await choix(page, '11').click();
    const s = (await lireDegres(harmonie(page))).map((x) => x.symbole);
    expect([s[0], s[1], s[4]]).toEqual(['Cmaj11', 'Dm11', 'G11']);
  });

  test('les choix d\'affichage sont gardés après rechargement (Notes, 24 cases, légende masquée)', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await ouvrirAffichage(page);
    await choix(page, 'Notes').click();
    await choix(page, '24').click();
    await choix(page, 'Masquée').click();
    await expect.poll(async () => { const p = await lireCle(page, CLE_HARMONIE); return p && [p.labelMode, p.frets, p.legend].join(','); }).toBe('notes,24,false');
    await page.reload();
    await ouvrirHarmonie(page, 'Progressions');
    await expect(harmonie(page).locator('.harm-legend')).toBeHidden();
    const m = await manche(page);
    expect(Math.max(...m.cases.map((c) => c.casee))).toBeGreaterThan(12);
    expect([...new Set(m.cases.map((c) => c.etiquette).filter(Boolean))].sort()).toEqual(['A', 'C', 'D', 'F']);
    void choixProgression; void G7;
  });
});
