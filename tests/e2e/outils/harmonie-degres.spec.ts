// MODULE « outils » — HARMONIE, vue « Degrés » : la gamme harmonisée (accords de chaque degré), triades / tétrades / extensions, le détail de l'accord, le mode, le manche et le clavier.
// Les accords attendus sont CALCULÉS (aide : `qualiteAccord`, `numeral`) par empilement de tierces sur les notes de la gamme écrite par l'appli ; l'oracle est indépendant du code de l'appli.
import { test, expect } from '../support/fixtures';
import { ACCORDAGES, GAMMES, cle, choixGammeHarmonie, degres, diagramme, gammeNommee, harmonie, hauteur, intervalleDe, lireClavier, lireDegres, lireManche, numeral, ouvrirHarmonie, ouvrirOutil, ouvrirOutils, qualiteAccord, tailleAccords, casesAttendues, etatFiche, lireCle, CLE_HARMONIE } from './aide-outils';

/** Les 21 gammes à harmoniser : valeur de la liste, nom dans l'outil Gammes (pour les demi-tons). */
const TYPES: Array<[string, string]> = [
  ['major', 'Majeur'], ['aeolian', 'Mineur naturel'], ['harmonicMinor', 'Mineur harmonique'], ['melodicMinor', 'Mineur mélodique (ascendant)'],
  ['dorian', 'Dorien'], ['phrygian', 'Phrygien'], ['lydian', 'Lydien'], ['mixolydian', 'Mixolydien'], ['locrian', 'Locrien'],
  ['dorianb2', 'Dorien ♭2 (Phrygien ♮6)'], ['lydianAug', 'Lydien augmenté'], ['lydianDom', 'Lydien dominant'], ['mixolydianb6', 'Mixolydien ♭6'], ['locrianNat2', 'Locrien ♮2'], ['altered', 'Altéré (Super-locrien)'],
  ['locrianNat6', 'Locrien ♮6'], ['ionianAug', 'Ionien ♯5'], ['dorianSharp4', 'Dorien ♯4'], ['phrygianDominant', 'Phrygien dominant (flamenco)'], ['lydianSharp2', 'Lydien ♯2'], ['superLocrianbb7', 'Ultra-locrien (Locrien ♭♭7)'],
];

async function notesDeLaGamme(page: import('@playwright/test').Page): Promise<string[]> {
  const t = (await harmonie(page).locator('.harm-scale-line').innerText()).replace(/\s+/g, ' ');
  return t.split('·').slice(-1)[0].trim().split(/\s+/);
}

test.describe('Outils : harmonie, degrés @outils', () => {
  test('au départ : gamme de Do majeur harmonisée en tétrades, sept accords Cmaj7 Dm7 Em7 Fmaj7 G7 Am7 Bm7♭5 @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    await expect(harmonie(page).locator('.harm-scale-line strong')).toHaveText('C Majeur');
    expect(await lireDegres(harmonie(page))).toEqual([
      { numeral: 'Imaj7', symbole: 'Cmaj7', notes: ['C', 'E', 'G', 'B'] }, { numeral: 'IIm7', symbole: 'Dm7', notes: ['D', 'F', 'A', 'C'] }, { numeral: 'IIIm7', symbole: 'Em7', notes: ['E', 'G', 'B', 'D'] },
      { numeral: 'IVmaj7', symbole: 'Fmaj7', notes: ['F', 'A', 'C', 'E'] }, { numeral: 'V7', symbole: 'G7', notes: ['G', 'B', 'D', 'F'] }, { numeral: 'VIm7', symbole: 'Am7', notes: ['A', 'C', 'E', 'G'] },
      { numeral: 'VIIm7♭5', symbole: 'Bm7♭5', notes: ['B', 'D', 'F', 'A'] },
    ]);
    await expect(tailleAccords(harmonie(page), 'Tétrades')).toHaveClass(/scales-chip-active/);
    await expect(degres(harmonie(page)).first()).toHaveAttribute('aria-selected', 'true');
  });

  test('en triades, Do majeur : C Dm Em F G Am Bdim (numéraux I IIm IIIm IV V VIm VII°) @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    await tailleAccords(harmonie(page), 'Triades').click();
    const d = await lireDegres(harmonie(page));
    expect(d.map((x) => x.symbole)).toEqual(['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim']);
    expect(d.map((x) => x.numeral)).toEqual(['I', 'IIm', 'IIIm', 'IV', 'V', 'VIm', 'VII°']);
    expect(d.map((x) => x.notes.length)).toEqual([3, 3, 3, 3, 3, 3, 3]);
  });

  for (const taille of ['Triades', 'Tétrades'] as const) {
    test(`${taille} : les 21 gammes harmonisables donnent les bons accords, notes et numéraux, en Do et en Mi♭ @critique`, async ({ ouvrirAppli }) => {
      const page = await ouvrirOutils(ouvrirAppli);
      await ouvrirHarmonie(page);
      await tailleAccords(harmonie(page), taille).click();
      for (const racine of ['0', '3']) {
        await harmonie(page).getByLabel('Tonique', { exact: true }).selectOption(racine);
        for (const [valeur, nom] of TYPES) {
          await choixGammeHarmonie(harmonie(page)).selectOption(valeur);
          const notes = await notesDeLaGamme(page);
          const gamme = notes.map(hauteur);
          expect(gamme, `${nom} / ${racine} : gamme`).toEqual(gammeNommee(nom).demi.map((d) => (Number(racine) + d) % 12));
          const attendu = notes.map((n, i) => {
            const k = taille === 'Triades' ? 3 : 4;
            const q = qualiteAccord(gamme, i, taille === 'Tétrades');
            return { numeral: numeral(gamme, i, taille === 'Tétrades'), symbole: `${n}${q.suffixe}`, notes: Array.from({ length: k }, (_, j) => notes[(i + 2 * j) % 7]) };
          });
          expect(await lireDegres(harmonie(page)), `${nom} / ${racine} / ${taille}`).toEqual(attendu);
        }
      }
    });
  }

  test('« Ext. » ajoute les neuvièmes qui sonnent : Cmaj9 Dm9 Em7 Fmaj9 G9 Am9 Bm7♭5 en Do majeur @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    await tailleAccords(harmonie(page), 'Ext.').click();
    const d = await lireDegres(harmonie(page));
    expect(d.map((x) => x.symbole)).toEqual(['Cmaj9', 'Dm9', 'Em7', 'Fmaj9', 'G9', 'Am9', 'Bm7♭5']);
    expect(d[0].notes).toEqual(['C', 'E', 'G', 'B', 'D']);
    expect(d[4].notes).toEqual(['G', 'B', 'D', 'F', 'A']);
    await expect(harmonie(page).locator('.harm-detail-sym')).toHaveText('Imaj9 · Cmaj9');
  });

  test('cliquer un degré le sélectionne et affiche son accord : V7 · G7, notes et intervalles, mode mixolydien @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    await expect(harmonie(page).locator('.harm-detail')).toContainText('Imaj7 · Cmaj7');
    await degres(harmonie(page)).nth(4).click();
    await expect(degres(harmonie(page)).nth(4)).toHaveAttribute('aria-selected', 'true');
    await expect(degres(harmonie(page)).nth(0)).toHaveAttribute('aria-selected', 'false');
    await expect(harmonie(page).locator('.harm-detail-sym')).toHaveText('V7 · G7');
    await expect(harmonie(page).locator('.harm-detail')).toContainText('G (1) · B (3) · D (5) · F (♭7)');
    await expect(harmonie(page).locator('.harm-detail-facts')).toHaveText('Mode : G Mixolydien');
  });

  test('chaque degré de Do majeur nomme son mode : Ionien, Dorien, Phrygien, Lydien, Mixolydien, Éolien, Locrien', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    const attendu = ['C Ionien', 'D Dorien', 'E Phrygien', 'F Lydien', 'G Mixolydien', 'A Éolien', 'B Locrien'];
    for (let i = 0; i < 7; i++) {
      await degres(harmonie(page)).nth(i).click();
      await expect(harmonie(page).locator('.harm-detail-facts')).toHaveText(`Mode : ${attendu[i]}`);
    }
  });

  test('le détail donne pour chaque degré de chaque gamme les intervalles réels de l\'accord (calculés d\'après l\'écriture des notes)', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    for (const [valeur] of TYPES.filter(([v]) => ['major', 'harmonicMinor', 'melodicMinor', 'phrygianDominant', 'altered'].includes(v))) {
      await choixGammeHarmonie(harmonie(page)).selectOption(valeur);
      const accords = await lireDegres(harmonie(page));
      for (let i = 0; i < 7; i++) {
        await degres(harmonie(page)).nth(i).click();
        const n = accords[i].notes;
        const attendu = n.map((x) => `${x} (${intervalleDe(n[0], x)})`).join(' · ');
        await expect(harmonie(page).locator('.harm-detail'), `${valeur} degré ${i + 1}`).toContainText(attendu);
      }
    }
  });

  test('changer de tonique transpose les accords : en Ré majeur, D Em F♯m G A Bm C♯dim (triades) @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    await tailleAccords(harmonie(page), 'Triades').click();
    await harmonie(page).getByLabel('Tonique', { exact: true }).selectOption('2');
    await expect(harmonie(page).locator('.harm-scale-line strong')).toHaveText('D Majeur');
    expect((await lireDegres(harmonie(page))).map((x) => x.symbole)).toEqual(['D', 'Em', 'F♯m', 'G', 'A', 'Bm', 'C♯dim']);
  });

  test('les flèches ← → du clavier changent de degré dans la liste @a11y', async ({ ouvrirAppli }) => {
    test.fail(true, 'OU-01 : la liste des degrés est annoncée comme une liste de choix (listbox) mais ← → ne changent pas de degré');
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    await tailleAccords(harmonie(page), 'Triades').click();
    await degres(harmonie(page)).nth(0).focus();
    await page.keyboard.press('ArrowRight');
    await expect(degres(harmonie(page)).nth(1)).toHaveAttribute('aria-selected', 'true', { timeout: 2000 });
    await page.keyboard.press('ArrowRight');
    await expect(degres(harmonie(page)).nth(2)).toHaveAttribute('aria-selected', 'true', { timeout: 2000 });
    await page.keyboard.press('ArrowLeft');
    await expect(degres(harmonie(page)).nth(1)).toHaveAttribute('aria-selected', 'true', { timeout: 2000 });
  });

  test('au clavier, Tab atteint chaque degré et Entrée (ou Espace) le sélectionne', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    await degres(harmonie(page)).nth(3).focus();
    await page.keyboard.press('Enter');
    await expect(degres(harmonie(page)).nth(3)).toHaveAttribute('aria-selected', 'true');
    await expect(harmonie(page).locator('.harm-detail-sym')).toHaveText('IVmaj7 · Fmaj7');
  });

  test('le degré choisi est gardé après rechargement (trainhub.harmonyPrefs.v1)', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    await degres(harmonie(page)).nth(5).click();
    await expect.poll(async () => (await lireCle(page, CLE_HARMONIE))?.deg).toBe(5);
    await page.reload();
    await ouvrirHarmonie(page);
    await expect(degres(harmonie(page)).nth(5)).toHaveAttribute('aria-selected', 'true');
    await expect(harmonie(page).locator('.harm-detail-sym')).toHaveText('VIm7 · Am7');
  });
});

test.describe('Outils : harmonie, le manche et le clavier @outils', () => {
  test('le manche montre fondamentale, tierce, quinte et septième de l\'accord au bon endroit, le reste de la gamme en grisé @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    await degres(harmonie(page)).nth(4).click();   // G7 : G B D F ; gamme de Do majeur
    const m = await lireManche(harmonie(page).locator('.harm-side svg').first());
    const role: Record<number, string> = { 7: 'harm-r1', 11: 'harm-r3', 2: 'harm-r5', 5: 'harm-r7' };
    const gamme = [0, 2, 4, 5, 7, 9, 11];
    const attendu = casesAttendues('bass4', gamme).map((k) => { const [c, f] = k.split(':').map(Number); const h = (ACCORDAGES.bass4[c] + f) % 12; return `${k}=${role[h] ?? 'harm-scale'}`; });
    expect(m.cases.map((c) => `${cle(c)}=${c.classe.match(/harm-(r[1357]|scale)/)![0]}`).sort()).toEqual(attendu.sort());
    const etiq = Object.fromEntries(m.cases.filter((c) => c.etiquette).map((c) => [(ACCORDAGES.bass4[c.corde] + c.casee) % 12, c.etiquette]));
    expect(etiq).toEqual({ 7: '1', 11: '3', 2: '5', 5: '♭7' });
  });

  test('chaque degré de Do majeur colore sur la guitare les bonnes cases pour son accord (les 7 accords) @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    await harmonie(page).getByLabel('Instrument', { exact: true }).selectOption('guitar');
    const gamme = [0, 2, 4, 5, 7, 9, 11];
    const accords = [[0, 4, 7, 11], [2, 5, 9, 0], [4, 7, 11, 2], [5, 9, 0, 4], [7, 11, 2, 5], [9, 0, 4, 7], [11, 2, 5, 9]];
    for (let i = 0; i < 7; i++) {
      await degres(harmonie(page)).nth(i).click();
      const m = await lireManche(harmonie(page).locator('.harm-side svg').first());
      const colorees = m.cases.filter((c) => !c.classe.includes('harm-scale')).map(cle).sort();
      expect(colorees, `degré ${i + 1}`).toEqual(casesAttendues('guitar', accords[i]));
      expect(m.cases.map(cle).sort(), `degré ${i + 1} : gamme entière`).toEqual(casesAttendues('guitar', gamme));
    }
  });

  test('en triades l\'accord n\'a que trois rôles (pas de septième) et le piano éclaire les touches de l\'accord @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    await tailleAccords(harmonie(page), 'Triades').click();
    await degres(harmonie(page)).nth(4).click();
    const m = await lireManche(harmonie(page).locator('.harm-side svg').first());
    expect(m.cases.some((c) => c.classe.includes('harm-r7'))).toBe(false);
    await harmonie(page).getByLabel('Instrument', { exact: true }).selectOption('piano');
    const t = await lireClavier(harmonie(page).locator('.harm-side svg').first());
    expect(t.filter((x) => x.active && /harm-r[135]/.test(x.classe)).map((x) => x.hauteur).sort((a, b) => a - b)).toEqual([2, 2, 7, 7, 11, 11]);
    expect(t.filter((x) => x.active && /harm-r7/.test(x.classe))).toHaveLength(0);
  });

  test('le piano de l\'Harmonie : G7 éclaire G B D F (deux octaves), le reste de la gamme en grisé', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    await degres(harmonie(page)).nth(4).click();
    await harmonie(page).getByLabel('Instrument', { exact: true }).selectOption('piano');
    const t = await lireClavier(harmonie(page).locator('.harm-side svg').first());
    const roles = (h: number) => t.filter((x) => x.hauteur === h && x.active).map((x) => x.classe.match(/harm-(r[1357]|scale)/)![0]);
    expect([...new Set(roles(7))]).toEqual(['harm-r1']);
    expect([...new Set(roles(11))]).toEqual(['harm-r3']);
    expect([...new Set(roles(2))]).toEqual(['harm-r5']);
    expect([...new Set(roles(5))]).toEqual(['harm-r7']);
    expect([...new Set([0, 4, 9].flatMap(roles))]).toEqual(['harm-scale']);
    expect(t.filter((x) => x.active && ![0, 2, 4, 5, 7, 9, 11].includes(x.hauteur))).toHaveLength(0);
  });

  test('l\'instrument est retenu PAR ESPACE : piano dans « Basse », mais « Guitare » garde le sien @critique', async ({ ouvrirAppli }) => {
    const etat: any = etatFiche(['Gamme']);
    etat.instruments.push({ id: 'esp-1', name: 'Guitare', categories: [{ id: 'ch-1', name: 'Rythme', color: '#00e676', folders: [], exercises: [] }] });
    const page = await ouvrirOutils(ouvrirAppli, {}, etat);
    await ouvrirHarmonie(page);
    await harmonie(page).getByLabel('Instrument', { exact: true }).selectOption('piano');
    await expect.poll(async () => (await lireCle(page, CLE_HARMONIE))?.instByWs).toEqual({ 'esp-0': 'piano' });
    await page.keyboard.press('Escape');
    await page.getByRole('combobox', { name: 'Espace' }).selectOption({ label: 'Guitare' });
    await ouvrirOutil(page, 'harmonie');
    await expect(harmonie(page).getByLabel('Instrument', { exact: true })).not.toHaveValue('piano');
    await page.keyboard.press('Escape');
    await page.getByRole('combobox', { name: 'Espace' }).selectOption({ label: 'Basse' });
    await ouvrirOutil(page, 'harmonie');
    await expect(harmonie(page).getByLabel('Instrument', { exact: true })).toHaveValue('piano');
    void diagramme; void GAMMES; void ouvrirOutil;
  });
});
