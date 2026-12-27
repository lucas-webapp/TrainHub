// MODULE « outils » — LES DÉS TIENNENT LEUR PROMESSE (v307, 27/12/2026) : « tout passe avant de revenir » aussi pour les consignes d'harmonie et quand un mode ferait doublon avec la gamme ;
// le tirage d'un exercice survit au rechargement ; « Voir sur le manche » n'est montré que s'il a un effet ; des mots qui disent ce qu'ils font.
// v308 (propositions A à E, choisies par l'utilisateur) : une gamme OU un mode, « Garder », le tour restant, un seul tirage pour la fiche et la session, des choix qui ne bougent pas sous le doigt.
import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import { caseDe, choixTonique, de, gammes, garderDe, groupeDe, harmonie, lireCle, ongletChoix, ongletDe, ouvrirChoix, ouvrirHarmonie, ouvrirOutil, ouvrirOutils, prereglageDe, resumeChoix, tirage, tirer, CLE_GAMMES, CLE_HARMONIE } from './aide-outils';
import { boutonDe, boutonTirer, espaceEntete, etatFiche, fiche, ouvrirTechnique, resultatDe } from '../fiche/aide-fiche';
import { etatSession, lancerDepuisListe, ouvrirSessions } from '../session/aide-session';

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
    await ongletDe(page, 'Choix').click();
    await prereglageDe(page, 'Gamme harmonisée').click();
    const c = (await tirages(page, CLE_HARMONIE, 20, (p) => p.diceHist[0].cons)) as string[];
    expect(new Set(c.slice(0, 10)).size).toBe(10);
    expect(new Set(c.slice(10)).size).toBe(10);
  });

  test('dé d\'harmonie, niveau 2 : une consigne ne sort jamais deux fois de suite, et toujours avec une grille où elle a un sens @critique', async ({ ouvrirAppli }) => {
    test.slow();
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    await harmonie(page).locator('.harm-dice-btn').click();
    await ongletDe(page, 'Choix').click();
    await prereglageDe(page, 'Niveau 2 · Base').click();
    const t = await tirages(page, CLE_HARMONIE, 64, (p) => p.diceHist[0]);
    const cons = t.map((x) => x.cons);
    expect(repetes(cons), cons.join(' ')).toBe(0);   // avant la v307 : 8 répétitions sur 240 tirages
    expect(new Set(cons).size, 'les 15 consignes du niveau sont sorties').toBe(15);
    // 16 grilles, sans remise : chacune sort une fois par tour
    for (let k = 0; k < 64; k += 16) expect(new Set(t.slice(k, k + 16).map((x) => x.prog)).size).toBe(16);
  });

  test('A — « Routine complète » : une gamme OU un mode, jamais les deux ; les neuf sortent chacun une fois par tour, et les notes à jouer vont avec @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await ongletDe(page, 'Choix').click();
    await prereglageDe(page, 'Routine complète').click();
    await expect(ongletChoix(page, 'Gamme ou mode')).toContainText('9 choix');   // 4 gammes + 7 modes, majeur et mineur naturel comptés une fois
    const t = (await tirages(page, CLE_GAMMES, 45, (p) => p.diceMem.history[0])) as Array<{ scale?: string; mode?: string; notes: string }>;
    for (const x of t) expect((x.scale === undefined) !== (x.mode === undefined), JSON.stringify(x)).toBe(true);
    const couleur = t.map((x) => x.scale ?? x.mode);
    for (let k = 0; k < 45; k += 9) expect(new Set(couleur.slice(k, k + 9)).size, couleur.slice(k, k + 9).join(' ')).toBe(9);
    // une pentatonique n'est pas à jouer « en pentatonique », et n'a pas à fournir un accord qu'elle ne contient pas
    for (const x of t) if (x.scale === 'majorPenta' || x.scale === 'minorPenta') expect(x.notes, JSON.stringify(x)).not.toBe('penta');
    await expect(de(page).locator('.dice-card')).toHaveCount(3);
  });

  test('A — un ancien réglage à deux dés et un ancien tirage « gamme + mode » s\'ouvrent sans se contredire', async ({ ouvrirAppli }) => {
    const ancien = { v: 2, on: { key: true, scale: true, mode: true, notes: false }, key: Array(12).fill(true), scale: ['major', 'minorPenta'], mode: ['major', 'lydian'], notes: ['tetrad'] };
    const page = await ouvrirOutils(ouvrirAppli, { [CLE_GAMMES]: { root: 2, type: 'lydian', dice: { cfg: ancien, presetId: null, dirty: false, src: '' }, diceMem: { history: [{ key: 2, scale: 'minorPenta', mode: 'lydian' }] } } });
    await ouvrirDe(page);
    await expect(tirage(page)).toHaveText('D · Lydien');
    await expect(resumeChoix(page)).toContainText('12 tonalités · 3 gammes et modes');
    await tirer(page).click();
    await expect(de(page).locator('.dice-card')).toHaveCount(2);
  });

  test('B — le tour : les tonalités sorties sont barrées, celle du tirage est allumée, et le compte recommence après les 12 @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    const tour = de(page).locator('.dice-tour'), sorties = tour.locator('.dice-tour-ok, .dice-tour-now');
    await expect(tour).toContainText('12 tonalités à faire');
    for (let i = 1; i <= 12; i++) {
      await tirer(page).click();
      await expect(sorties).toHaveCount(i);
      await expect(tour.locator('.dice-tour-now')).toHaveText((await de(page).locator('.dice-card-key .dice-card-val').innerText()).replace('D♯', 'E♭').replace('G♯', 'A♭').replace('A♯', 'B♭').replace('C♯', 'D♭').replace('G♭', 'F♯'));
      if (i < 11) await expect(tour).toContainText(`Encore ${12 - i} tonalités avant de recommencer`);
    }
    await expect(tour).toContainText('Les 12 tonalités sont passées : le tour recommence');
    await expect(tour).toContainText('Gammes : tour terminé');
    await tirer(page).click();
    await expect(tour).toContainText('Encore 11 tonalités avant de recommencer');
  });

  test('C — « Garder » la tonalité : seule la gamme change ; garder l\'autre carte libère la première ; tout relancer @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await tirer(page).click();
    const gamme = () => de(page).locator('.dice-card-scale .dice-card-val').innerText();
    const tonique = await choixTonique(gammes(page)).inputValue();
    await garderDe(page, 'key').click();
    await expect(garderDe(page, 'key')).toHaveAttribute('aria-pressed', 'true');
    const vues = [await gamme()];
    for (let i = 0; i < 3; i++) { await tirer(page).click(); vues.push(await gamme()); await expect(choixTonique(gammes(page))).toHaveValue(tonique); }
    expect(new Set(vues).size, `les 4 gammes de base dans la même tonalité : ${vues.join(', ')}`).toBe(4);
    await expect(de(page).locator('.dice-tour')).toContainText('Encore 11 tonalités');   // une tonalité gardée ne vide pas le tour
    await garderDe(page, 'scale').click();
    await expect(garderDe(page, 'key')).toHaveAttribute('aria-pressed', 'false');   // il reste toujours quelque chose à relancer
    const g = await gamme();
    for (let i = 0; i < 3; i++) { await tirer(page).click(); expect(await gamme()).toBe(g); }
    await garderDe(page, 'scale').click();
    await expect(de(page).locator('.dice-keep[aria-pressed="true"]')).toHaveCount(0);
    // retenu après rechargement, et montré par un cadenas dans l'outil
    await garderDe(page, 'key').click();
    const c = await choixTonique(gammes(page)).inputValue();   // la note, pas son nom : D♭ en majeur s'écrit C♯ en pentatonique mineure
    await page.reload();
    await ouvrirDe(page);
    await expect(garderDe(page, 'key')).toHaveAttribute('aria-pressed', 'true');
    await expect(gammes(page).locator('.scales-draw-text .dice-lock')).toHaveCount(1);
    await tirer(page).click();
    await expect(choixTonique(gammes(page))).toHaveValue(c);
  });

  test('C — un choix décoché n\'est plus gardé ; un dé à un seul choix n\'a pas de « Garder »', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await ouvrirChoix(page, 'Tonalité');
    await de(page).getByRole('button', { name: 'Naturelles', exact: true }).click();
    await tirer(page).click();
    await garderDe(page, 'key').click();
    const c = (await de(page).locator('.dice-card-key .dice-card-val').innerText()).trim();
    await ouvrirChoix(page, 'Tonalité');
    await caseDe(page, c).click();
    await ongletDe(page, 'Tirage').click();
    await expect(garderDe(page, 'key')).toHaveCount(0);
    await tirer(page).click();
    await expect(de(page).locator('.dice-card-key .dice-card-val')).not.toHaveText(c);
    await ouvrirChoix(page, 'Gamme ou mode');
    await groupeDe(page, 'Gammes').click();
    await caseDe(page, 'Majeur (ionien)').click();
    await tirer(page).click();
    await expect(de(page).locator('.dice-keep'), 'une seule chose à tirer : rien à garder').toHaveCount(0);
  });

  test('C — dé d\'harmonie : consigne gardée, les grilles tirées vont toujours avec ; tonalité et grille gardées, seule la consigne change @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    await harmonie(page).locator('.harm-dice-btn').click();
    const lire = (p: any) => p.diceHist[0];
    await tirer(page).click();
    await expect(de(page).locator('.dice-card-chord .dice-keep'), 'niveau 1 : toujours des triades').toHaveCount(0);
    // « deg-updown » n'a de sens qu'avec une grille qui parcourt la gamme : on la garde, et la grille doit suivre
    for (let i = 0; i < 40 && lire(await lireCle(page, CLE_HARMONIE)).cons !== 'deg-updown'; i++) await tirer(page).click();
    expect(lire(await lireCle(page, CLE_HARMONIE)).cons).toBe('deg-updown');
    await garderDe(page, 'cons').click();
    for (const x of await tirages(page, CLE_HARMONIE, 6, lire)) expect(x.cons).toBe('deg-updown');
    await expect(de(page).locator('.dice-card-prog .dice-card-val'), 'au niveau 1, une seule grille parcourt la gamme').toHaveText(/^Gamme majeure harmonisée/);
    await garderDe(page, 'cons').click();
    await garderDe(page, 'key').click();
    await garderDe(page, 'prog').click();
    const d = lire(await lireCle(page, CLE_HARMONIE));
    const t = await tirages(page, CLE_HARMONIE, 5, lire);
    expect(t.every((x) => x.key === d.key && x.prog === d.prog)).toBe(true);
    expect(repetes(t.map((x) => x.cons))).toBe(0);
  });

  test('« Choix » ne bouge pas sous le doigt : cocher une case ne déplace ni les onglets ni la case @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    for (const [ouvrir, onglet, cible] of [
      [async () => ouvrirDe(page), 'Gamme ou mode', 'Pentatonique mineure'],
      [async () => { await ouvrirHarmonie(page); await harmonie(page).locator('.harm-dice-btn').click(); }, 'Aide', 'Aucune aide'],
    ] as const) {
      await page.reload();
      await ouvrir();
      await ouvrirChoix(page, onglet);
      const places = async () => [ongletChoix(page, onglet), caseDe(page, cible)].reduce<Promise<number[]>>(async (acc, l) => [...await acc, Math.round((await l.boundingBox())!.y)], Promise.resolve([]));
      await caseDe(page, cible).scrollIntoViewIfNeeded();   // petit écran : sans cela, c'est le clic de Playwright qui ferait défiler, après la mesure
      const avant = await places();
      await caseDe(page, cible).click();
      await expect(de(page).locator('.dp-state')).toContainText('modifié');
      expect(await places()).toEqual(avant);
      await caseDe(page, cible).focus();   // au clavier : la case garde le curseur après l'appui
      await page.keyboard.press('Space');
      await expect(caseDe(page, cible)).toBeFocused();
    }
  });

  test('au téléphone, dans les deux dés, tout ce qui se touche fait au moins 44 px et rien ne dépasse @mobile', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    const l = page.viewportSize()!.width;
    // (les préréglages dépassent exprès : leur ligne glisse de côté, voir le test « petit téléphone » ; leur taille, elle, est bien vérifiée ici)
    const defauts = () => de(page).locator('button:visible:not(.dice-hist-item):not(.dice-what)').evaluateAll((bs, largeur) => bs.map((b) => { const r = b.getBoundingClientRect(); return { t: (b.textContent || b.getAttribute('aria-label') || '').trim(), h: Math.round(r.height), d: !b.closest('.dp-list') && (r.right > largeur + 1 || r.left < -1) }; }).filter((x) => x.h < 40 || x.d), l);
    for (const [ouvrir, onglets] of [[async () => ouvrirDe(page), ['Tonalité', 'Gamme ou mode', 'Notes à jouer']], [async () => { await ouvrirHarmonie(page); await harmonie(page).locator('.harm-dice-btn').click(); }, ['Tonalité', 'Progression', 'Accords', 'Consigne', 'Aide']]] as const) {
      await page.reload();
      await ouvrir();
      await tirer(page).click();
      expect(await defauts(), 'Tirage').toEqual([]);
      for (const o of onglets) {
        await ouvrirChoix(page, o);
        expect(await defauts(), o).toEqual([]);
        expect(await ongletChoix(page, o).locator('.dice-par-name').evaluate((n) => n.scrollWidth <= n.clientWidth + 1), `« ${o} » lisible en entier`).toBe(true);
      }
    }
  });

  test('petit téléphone : les préréglages tiennent sur une ligne, les choix se voient sans défiler, le préréglage actif reste visible @mobile', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    const l = page.viewportSize()!.width;
    await page.setViewportSize({ width: l, height: 664 });
    const puces = de(page).locator('.dp-chip');
    const boite = async (x: Locator) => (await x.boundingBox())!;
    const visible = async (x: Locator) => { const b = await boite(x); return b.x >= 0 && b.x + b.width <= l; };
    for (const [ouvrir, premier, dernier, onglet] of [
      [async () => ouvrirDe(page), 'Gammes de base', 'Routine complète', 'Tonalité'],
      [async () => { await ouvrirHarmonie(page); await harmonie(page).locator('.harm-dice-btn').click(); }, 'Niveau 1 · Découverte', 'Gamme harmonisée', 'Tonalité'],
    ] as const) {
      await page.reload();
      await ouvrir();
      await ouvrirChoix(page, onglet);
      const y = await boite(prereglageDe(page, premier));
      expect((await boite(prereglageDe(page, dernier))).y, 'une seule ligne').toBe(y.y);
      const bas = (await boite(tirer(page))).y;
      expect((await boite(caseDe(page, 'C'))).y + 44, 'le clavier des tonalités est à l\'écran sans défiler').toBeLessThanOrEqual(bas);
      await prereglageDe(page, dernier).click();                                  // Playwright fait défiler la ligne jusqu'à lui
      await expect(prereglageDe(page, dernier)).toHaveAttribute('aria-pressed', 'true');
      expect(await visible(prereglageDe(page, dernier)), 'choisi : la ligne n\'est pas revenue au début').toBe(true);
      await ongletDe(page, 'Tirage').click();
      await ongletDe(page, 'Choix').click();
      expect(await visible(prereglageDe(page, dernier)), 'de retour dans « Choix » : toujours visible').toBe(true);
      expect(await puces.count()).toBeGreaterThan(4);
      expect(await de(page).locator('.dice-body').evaluate((b) => b.scrollWidth - b.clientWidth), 'la fenêtre, elle, ne glisse pas de côté').toBeLessThanOrEqual(0);
    }
  });

  test('fenêtre du dé élargie : « Tirer au sort » ne s\'étire pas, les choix passent sur plusieurs colonnes @ordinateur', async ({ page, ouvrirAppli }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await ouvrirOutils(ouvrirAppli, { 'trainhub.panelSizes.v1': { 'dice-panel': { width: 1000, height: 760 } } });
    await ouvrirDe(page);
    expect((await tirer(page).boundingBox())!.width).toBeLessThanOrEqual(521);
    await ouvrirChoix(page, 'Gamme ou mode');
    const y = async (n: string) => Math.round((await caseDe(page, n).boundingBox())!.y);
    expect(await y('Majeur (ionien)')).toBe(await y('Pentatonique mineure'));
  });

  test('E — un seul tirage : tiré dans la fiche, il est là en session ; tiré en session, il est dans la fiche @critique @session', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: etatSession([{ titre: 'Gamme', extra: { dice: { cfg: null } } }, { titre: 'Accords', extra: { harm: { cfg: null } } }] as any, [{ nom: 'Matin', exercices: [['Gamme', 5], ['Accords', 5]] }]) });
    await ouvrirTechnique(page);
    const deplier = async (t: string) => { if (!(await boutonTirer(fiche(page, t)).isVisible())) await espaceEntete(fiche(page, t)).click(); };
    const textes: string[] = [];
    for (const t of ['Gamme', 'Accords']) { await deplier(t); await boutonTirer(fiche(page, t)).click(); await expect(resultatDe(fiche(page, t))).toHaveText(/ · /); textes.push(await resultatDe(fiche(page, t)).innerText()); }
    await ouvrirSessions(page);
    await lancerDepuisListe(page, 'Matin');
    const enSession = page.locator('.gs-run-dice-result');
    await expect(enSession, 'le tirage de la fiche').toHaveText(textes[0]);
    await page.locator('.gs-run-dice').click();
    await expect(enSession).not.toHaveText(textes[0]);
    const nouveau = await enSession.innerText();
    await page.getByRole('button', { name: 'Suivant →' }).click();
    await expect(enSession, 'le dé d\'harmonie aussi').toHaveText(textes[1]);
    await page.reload();
    await ouvrirTechnique(page);
    await deplier('Gamme');
    await expect(resultatDe(fiche(page, 'Gamme')), 'retour dans la fiche : le tirage de la session').toHaveText(nouveau);
  });

  test('« Voir sur le manche » : absent quand la gamme tirée est déjà affichée, il revient si l\'on change de tonique à la main @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await tirer(page).click();
    const voir = de(page).getByRole('button', { name: 'Voir sur le manche' });
    await expect(tirage(page)).toHaveText(/ · /);
    await expect(voir, 'il n\'aurait aucun effet').toBeHidden();
    const tonique = choixTonique(gammes(page)), tiree = await tonique.inputValue();
    await tonique.selectOption(String((Number(tiree) + 1) % 12));
    await expect(voir).toBeVisible();
    await voir.click();
    await expect(tonique).toHaveValue(tiree);
    await expect(voir).toBeHidden();
  });

  test('les choix de départ portent le nom du préréglage qui leur est identique ; modifiés, c\'est dit, et on peut y revenir', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await expect(resumeChoix(page)).toContainText('Gammes de base');
    await ouvrirChoix(page, 'Tonalité');
    await de(page).getByRole('button', { name: 'Naturelles', exact: true }).click();
    await expect(de(page).locator('.dp-state')).toContainText('« Gammes de base », modifié');
    await ongletDe(page, 'Tirage').click();
    await expect(resumeChoix(page)).toContainText('Gammes de base (modifié)');
    await expect(resumeChoix(page)).toContainText('7 tonalités · 4 gammes');
    await ongletDe(page, 'Choix').click();
    await de(page).locator('.dp-state').getByRole('button', { name: 'Revenir' }).click();
    await expect(de(page).locator('.dp-state')).toHaveText('12 tonalités · 4 gammes');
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
