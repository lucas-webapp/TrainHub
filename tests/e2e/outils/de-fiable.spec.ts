// MODULE « outils » — LES DÉS TIENNENT LEUR PROMESSE (v307, 27/12/2026) : « tout passe avant de revenir » aussi pour les consignes d'harmonie et quand un mode ferait doublon avec la gamme ;
// le tirage d'un exercice survit au rechargement ; « Voir sur le manche » n'est montré que s'il a un effet ; des mots qui disent ce qu'ils font.
import type { Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import { choixTonique, de, gammes, harmonie, lireCle, ongletDe, ouvrirHarmonie, ouvrirOutil, ouvrirOutils, tirer, CLE_GAMMES, CLE_HARMONIE } from './aide-outils';
import { boutonDe, boutonTirer, espaceEntete, etatFiche, fiche, ouvrirTechnique, resultatDe } from '../fiche/aide-fiche';

const pop = (page: Page) => page.locator('.harm-pop');
const rubrique = (page: Page, nom: string) => de(page).locator('.dice-rub', { hasText: nom });
const ouvrirDe = async (page: Page) => { await ouvrirOutil(page, 'gammes'); await gammes(page).locator('.scales-dice-btn').click(); await expect(de(page)).toBeVisible(); };
/** `n` tirages d'affilée : ce que l'appli a retenu de chacun (préférences de l'appareil). */
async function tirages(page: Page, cle: string, n: number, lire: (prefs: any) => any): Promise<any[]> {
  const r: any[] = [];
  for (let i = 0; i < n; i++) { await tirer(page).click(); r.push(lire(await lireCle(page, cle))); }
  return r;
}
const repetes = (l: any[]) => l.filter((x, i) => i > 0 && x === l[i - 1]).length;

test.describe('Dés fiables @outils', () => {
  test('dé d\'harmonie : les 10 consignes de « Gamme harmonisée » passent toutes avant qu\'une revienne @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    await harmonie(page).locator('.harm-dice-btn').click();
    await ongletDe(page, 'Préréglages').click();
    await de(page).locator('.dice-hist-item', { hasText: 'Gamme harmonisée' }).click();
    const c = (await tirages(page, CLE_HARMONIE, 20, (p) => p.diceHist[0].cons)) as string[];
    expect(new Set(c.slice(0, 10)).size).toBe(10);
    expect(new Set(c.slice(10)).size).toBe(10);
  });

  test('dé d\'harmonie, niveau 2 : une consigne ne sort jamais deux fois de suite, et toujours avec une grille où elle a un sens @critique', async ({ ouvrirAppli }) => {
    test.slow();
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    await harmonie(page).locator('.harm-dice-btn').click();
    await ongletDe(page, 'Préréglages').click();
    await de(page).locator('.dice-hist-item', { hasText: 'Niveau 2' }).click();
    const t = await tirages(page, CLE_HARMONIE, 64, (p) => p.diceHist[0]);
    const cons = t.map((x) => x.cons);
    expect(repetes(cons), cons.join(' ')).toBe(0);   // avant la v307 : 8 répétitions sur 240 tirages
    expect(new Set(cons).size, 'les 15 consignes du niveau sont sorties').toBe(15);
    // 16 grilles, sans remise : chacune sort une fois par tour
    for (let k = 0; k < 64; k += 16) expect(new Set(t.slice(k, k + 16).map((x) => x.prog)).size).toBe(16);
  });

  test('gamme « Majeur » seule + modes : jamais « Majeur · Ionien », et les six autres modes sortent chacun une fois par tour @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await ongletDe(page, 'Réglages').click();
    await rubrique(page, 'Ce qu\'on tire au sort').click();
    await pop(page).getByText('Mode', { exact: true }).click();
    await pop(page).getByRole('button', { name: 'OK' }).click();
    await rubrique(page, 'Gammes possibles').click();
    await pop(page).getByRole('button', { name: 'Aucun' }).click();
    await pop(page).getByText('Majeur', { exact: true }).click();
    await pop(page).getByRole('button', { name: 'OK' }).click();
    const modes = (await tirages(page, CLE_GAMMES, 18, (p) => p.diceMem?.history?.[0]?.mode ?? p.diceHist?.[0]?.mode)) as string[];
    expect(modes).not.toContain('major');
    expect(repetes(modes), modes.join(' ')).toBe(0);
    for (let k = 0; k < 18; k += 6) expect(new Set(modes.slice(k, k + 6)).size, modes.join(' ')).toBe(6);
  });

  test('« Voir sur le manche » : absent quand la gamme tirée est déjà affichée, il revient si l\'on change de tonique à la main @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await expect(de(page).locator('.dice-empty')).toContainText('s\'affiche aussitôt sur le manche');
    await tirer(page).click();
    const voir = de(page).locator('button.dice-view');
    await expect(de(page).locator('.dice-card-shown')).toHaveCount(1);
    await expect(voir, 'il n\'aurait aucun effet').toBeHidden();
    const tonique = choixTonique(gammes(page)), tiree = await tonique.inputValue();
    await tonique.selectOption(String((Number(tiree) + 1) % 12));
    await expect(voir).toBeVisible();
    await voir.click();
    await expect(tonique).toHaveValue(tiree);
    await expect(voir).toBeHidden();
  });

  test('le réglage de départ porte le nom du préréglage qui lui est identique ; modifié, il redevient « non enregistré »', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    const choisi = de(page).getByLabel('Préréglage').locator('option:checked');
    await expect(choisi).toHaveText('Gammes de base');
    await ongletDe(page, 'Réglages').click();
    await rubrique(page, 'Tonalités possibles').click();
    await pop(page).getByRole('button', { name: 'Naturelles' }).click();
    await pop(page).getByRole('button', { name: 'OK' }).click();
    await ongletDe(page, 'Tirage').click();
    await expect(choisi).toHaveText('Réglage non enregistré');
  });

  test('le tirage d\'un exercice est retrouvé après rechargement, pour les deux dés ; retirer le dé l\'oublie @critique @fiche', async ({ ouvrirAppli }) => {
    const depart = etatFiche([{ titre: 'Gamme', extra: { dice: { cfg: null } } }, { titre: 'Accords', extra: { harm: { cfg: null } } }]);
    const page = await ouvrirAppli({ accueil: 'jamais', etat: depart });
    await ouvrirTechnique(page);
    const titres = ['Gamme', 'Accords'], textes: Record<string, string> = {};
    for (const t of titres) {
      await boutonTirer(fiche(page, t)).click();
      await expect(resultatDe(fiche(page, t))).toHaveText(/ · /);
      textes[t] = await resultatDe(fiche(page, t)).innerText();
    }
    const retenu = () => page.evaluate(() => JSON.parse(localStorage.getItem('trainhub.diceDrawn.v1')!));
    expect(Object.keys((await retenu()).d)).toHaveLength(1);
    expect(Object.keys((await retenu()).h)).toHaveLength(1);
    await page.reload();
    await ouvrirTechnique(page);
    for (const t of titres) {
      if (!(await boutonTirer(fiche(page, t)).isVisible())) await espaceEntete(fiche(page, t)).click();   // au rechargement, une fiche peut revenir repliée
      await expect(resultatDe(fiche(page, t))).toHaveText(textes[t]);
    }
    await boutonDe(fiche(page, 'Accords')).click();
    await page.getByRole('button', { name: 'Retirer', exact: true }).click();
    await expect.poll(async () => Object.keys((await retenu()).h).length).toBe(0);
  });
});
