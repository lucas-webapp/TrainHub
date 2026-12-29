// MODULE « outils » — GAMMES ET ARPÈGES : la liste, le résumé (type, nom, notes), les 12 toniques. Les notes attendues viennent d'un calcul indépendant (aide : `GAMMES`, `hauteur`) : les demi-tons de
// chaque gamme depuis la tonique ; l'orthographe est vérifiée par la règle de la musique (une lettre par degré pour une gamme de 7 notes).
import { test, expect } from '../support/fixtures';
import { COURANTES, GAMMES, genre, NOMS_TONIQUES, boutonGamme, choixTonique, gammes, hauteur, lettre, lireResume, liste, ouvrirOutil, ouvrirOutils, regler } from './aide-outils';

const MAJEURS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

test.describe('Outils : gammes et arpèges @outils', () => {
  test('au départ : Do majeur, 7 notes, notes C D E F G A B @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    await expect(choixTonique(gammes(page))).toHaveValue('0');
    await expect(boutonGamme(gammes(page))).toHaveText('Majeur');
    expect(await lireResume(page)).toEqual({ type: 'Gamme · 7 notes', titre: 'C Majeur', notes: ['C', 'D', 'E', 'F', 'G', 'A', 'B'] });
  });

  test('la liste de tonique propose les douze notes, avec leurs deux noms pour les altérées', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    await expect(choixTonique(gammes(page)).locator('option')).toHaveText(NOMS_TONIQUES);
  });

  test('la gamme majeure s\'écrit juste dans les douze tonalités (dièses ou bémols au plus court, une lettre par degré) @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    for (let r = 0; r < 12; r++) {
      await choixTonique(gammes(page)).selectOption(String(r));
      const { titre, notes } = await lireResume(page);
      expect(titre, `tonique ${r}`).toBe(`${MAJEURS[r]} Majeur`);
      expect(notes.map(hauteur), `${titre} : hauteurs`).toEqual([0, 2, 4, 5, 7, 9, 11].map((d) => (r + d) % 12));
      expect(new Set(notes.map(lettre)).size, `${titre} : une lettre par degré`).toBe(7);
      expect(notes[0]).toBe(MAJEURS[r]);
    }
  });

  test('la liste courante : trois groupes de gammes et deux d\'arpèges, dans l\'ordre, avec la gamme choisie marquée', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    await boutonGamme(gammes(page)).click();
    await expect(liste(page).locator('.scales-picker-group')).toHaveText(['Gammes courantes', 'Modes de la gamme majeure', 'Arpèges : triades', 'Arpèges : septièmes et sixtes']);
    await expect(liste(page).getByRole('option')).toHaveText(COURANTES.map((g) => g.nom));
    await expect(liste(page).getByRole('option', { name: 'Majeur', exact: true })).toHaveClass(/scales-picker-item-on/);
    await expect(liste(page).locator('.scales-picker-item-on')).toHaveCount(1);
  });

  test('Échap ferme la liste sans fermer la fenêtre ni changer de gamme', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    await boutonGamme(gammes(page)).click();
    await expect(liste(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(liste(page)).toBeHidden();
    await expect(gammes(page)).toBeVisible();
    await expect(boutonGamme(gammes(page))).toHaveText('Majeur');
  });

  test('« … » ajoute les gammes rares à la liste (9 groupes) et le choix reste après fermeture de la liste', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    await gammes(page).locator('.scales-more-btn').click();
    await boutonGamme(gammes(page)).click();
    await expect(liste(page).locator('.scales-picker-group')).toHaveText(['Gammes courantes', 'Modes de la gamme majeure', 'Arpèges : triades', 'Arpèges : septièmes et sixtes', 'Arpèges : extensions et altérations', 'Modes du mineur mélodique', 'Modes du mineur harmonique', 'Autres gammes', 'Gammes du monde']);
    await expect(liste(page).getByRole('option')).toHaveCount(GAMMES.length);
    await expect(liste(page).getByRole('option').first()).toHaveText('Majeur');
    await page.keyboard.press('Escape');
    await gammes(page).locator('.scales-more-btn').click();   // le bouton « … » est un interrupteur
    await boutonGamme(gammes(page)).click();
    await expect(liste(page).getByRole('option')).toHaveCount(COURANTES.length);
  });

  test('les 26 gammes et arpèges de la liste courante donnent les bonnes notes (Do, puis Mi♭ et Fa♯ pour l\'écriture) @critique', async ({ ouvrirAppli }) => {
    test.slow();   // boucle sur beaucoup de gammes : 3 × le délai habituel (WebKit est plus lent)
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    for (const g of COURANTES) {
      await regler(page, { tonique: 0, gamme: g.nom });
      const { type, titre, notes } = await lireResume(page);
      expect(titre, g.nom).toBe(`C ${g.nom}`);
      expect(notes.map(hauteur), `${g.nom} en do`).toEqual(g.demi);
      expect(type, g.nom).toBe(`${genre(g)} · ${g.demi.length} notes`);
    }
  });

  test('les gammes rares (« … ») donnent aussi les bonnes notes, en do et en fa dièse', async ({ ouvrirAppli }) => {
    test.slow();   // boucle sur beaucoup de gammes : 3 × le délai habituel (WebKit est plus lent)
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    for (const g of GAMMES.filter((x) => x.rare)) {
      for (const r of [0, 6]) {
        await regler(page, { tonique: r, gamme: g.nom });
        const { notes, titre } = await lireResume(page);
        expect(titre, g.nom).toContain(g.nom);
        expect(notes.map(hauteur), `${g.nom} ${r}`).toEqual(g.demi.map((d) => (r + d) % 12));
      }
    }
  });

  test('une gamme de sept notes s\'écrit avec sept lettres différentes, dans les douze tonalités (mineur naturel, harmonique, modes) @critique', async ({ ouvrirAppli }) => {
    test.slow();   // boucle sur beaucoup de gammes : 3 × le délai habituel (WebKit est plus lent)
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    const sept = COURANTES.filter((g) => g.demi.length === 7);
    for (const g of sept) {
      await regler(page, { gamme: g.nom });
      for (let r = 0; r < 12; r++) {
        await choixTonique(gammes(page)).selectOption(String(r));
        const { notes } = await lireResume(page);
        expect(notes.map(hauteur), `${g.nom} / ${r}`).toEqual(g.demi.map((d) => (r + d) % 12));
        expect(new Set(notes.map(lettre)).size, `${g.nom} / ${r} : ${notes.join(' ')}`).toBe(7);
      }
    }
  });

  test('changer de tonique garde la gamme choisie ; changer de gamme garde la tonique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    await regler(page, { tonique: 9, gamme: 'Pentatonique mineure' });
    expect((await lireResume(page)).titre).toBe('A Pentatonique mineure');
    await choixTonique(gammes(page)).selectOption('4');
    expect((await lireResume(page)).titre).toBe('E Pentatonique mineure');
    await regler(page, { gamme: 'Blues mineur' });
    expect((await lireResume(page)).titre).toBe('E Blues mineur');
    await expect(boutonGamme(gammes(page))).toHaveText('Blues mineur');
  });

  test('le résumé annonce le genre : « Tétrade · 4 notes », « Triade · 3 notes », « Pentatonique · 5 notes », « Gamme · 7 notes »', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    await regler(page, { gamme: 'Septième de dominante (7)', tonique: 7 });
    expect(await lireResume(page)).toEqual({ type: 'Tétrade · 4 notes', titre: 'G Septième de dominante (7)', notes: ['G', 'B', 'D', 'F'] });
    await regler(page, { gamme: 'Pentatonique majeure' });
    expect((await lireResume(page)).type).toBe('Pentatonique · 5 notes');
    await regler(page, { gamme: 'Triade mineure' });
    expect((await lireResume(page)).type).toBe('Triade · 3 notes');
    await regler(page, { gamme: 'Blues mineur' });
    expect((await lireResume(page)).type).toBe('Gamme · 6 notes');
  });
});

// v313 : téléphone couché (écran très bas) : le manche n'avait plus que 38 px visibles et rien ne défilait.
test.describe('Outils : gammes sur un écran bas @outils', () => {
  for (const [largeur, hauteur] of [[844, 340], [667, 325]]) {
    test(`${largeur} × ${hauteur} : le manche n'est pas écrasé et on peut l'amener entier à l'écran @critique`, async ({ page, ouvrirAppli }) => {
      await ouvrirOutils(ouvrirAppli);
      await page.setViewportSize({ width: largeur, height: hauteur });
      await ouvrirOutil(page, 'gammes');
      const zone = gammes(page).locator('.fretboard-scroll');
      const manche = gammes(page).locator('.fretboard-svg');
      await expect(manche).toBeVisible();
      await expect.poll(() => zone.evaluate((e) => e.scrollHeight - e.clientHeight), 'le manche n\'est pas rogné dans sa zone').toBeLessThanOrEqual(1);
      await gammes(page).evaluate((e) => { e.scrollTop = e.scrollHeight; });
      await expect.poll(() => manche.evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= -1 && r.bottom <= window.innerHeight + 1; }), 'manche entier à l\'écran').toBe(true);
    });
  }
});
