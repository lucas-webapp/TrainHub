// MODULE « outils » — LE DIAGRAMME : manche de basse (4 et 5 cordes), de guitare, clavier de piano. Le dessin est comparé à un calcul indépendant : pour chaque corde (accordage standard) et chaque case,
// la note est-elle dans la gamme ? Les étiquettes (Intervalles / Notes), la tonique, le nombre de cases (12 / 24) et la taille du dessin sont vérifiés.
import { test, expect } from '../support/fixtures';
import { ACCORDAGES, GAMMES, NOMS_INSTRUMENTS, casesAttendues, cle, choixInstrument, diagramme, gammes, hauteur, intervalleDe, lireClavier, lireManche, lireResume, ouvrirOutil, ouvrirOutils, regler } from './aide-outils';

const MANCHES = ['bass4', 'bass5', 'guitar'];

test.describe('Outils : le manche @outils', () => {
  for (const inst of MANCHES) {
    test(`${NOMS_INSTRUMENTS[inst]} : ${ACCORDAGES[inst].length} cordes, et Do majeur colore exactement les bonnes cases (12 cases) @critique`, async ({ ouvrirAppli }) => {
      const page = await ouvrirOutils(ouvrirAppli);
      await ouvrirOutil(page, 'gammes');
      await regler(page, { instrument: inst });
      const m = await lireManche(diagramme(gammes(page)));
      expect(m.cordes).toBe(ACCORDAGES[inst].length);
      expect(m.cases.map(cle).sort()).toEqual(casesAttendues(inst, [0, 2, 4, 5, 7, 9, 11]));
      expect(m.cases.every((c) => c.casee >= 0 && c.casee <= 12)).toBe(true);
    });
  }

  test('la tonique est la seule case marquée « racine » : toutes les cases de la note Do, et elles seules @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    for (const inst of MANCHES) {
      await regler(page, { instrument: inst, tonique: 5, gamme: 'Mixolydien' });
      const m = await lireManche(diagramme(gammes(page)));
      expect(m.cases.filter((c) => c.racine).map(cle).sort(), `${inst} : racines`).toEqual(casesAttendues(inst, [5]));
    }
  });

  test('chaque gamme courante de sept notes, sur la guitare et la basse, colore les bonnes cases dans trois tonalités @critique', async ({ ouvrirAppli }) => {
    test.slow();   // boucle sur beaucoup de gammes : 3 × le délai habituel (WebKit est plus lent)
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    for (const g of GAMMES.filter((x) => !x.rare)) {
      for (const [inst, r] of [['guitar', 0], ['bass4', 3], ['bass5', 10]] as const) {
        await regler(page, { instrument: inst, tonique: r, gamme: g.nom });
        const m = await lireManche(diagramme(gammes(page)));
        expect(m.cases.map(cle).sort(), `${g.nom} / ${inst} / ${r}`).toEqual(casesAttendues(inst, g.demi.map((d) => (r + d) % 12)));
      }
    }
  });

  test('mode « Notes » : l\'étiquette de chaque case est le nom de la note, tel qu\'écrit dans le résumé (Mi♭ majeur sur la basse) @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    await regler(page, { instrument: 'bass4', tonique: 3, gamme: 'Majeur', mode: 'Notes' });
    const { notes } = await lireResume(page);
    expect(notes).toEqual(['E♭', 'F', 'G', 'A♭', 'B♭', 'C', 'D']);
    const m = await lireManche(diagramme(gammes(page)));
    for (const c of m.cases) {
      const note = (ACCORDAGES.bass4[c.corde] + c.casee) % 12;
      expect(c.etiquette, `corde ${c.corde} case ${c.casee}`).toBe(notes.find((n) => hauteur(n) === note));
    }
  });

  test('mode « Intervalles » : 1, 2, 3 … ; en mineur naturel ♭3, ♭6, ♭7 (calculés d\'après l\'écriture des notes) @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    for (const [nom, r] of [['Majeur', 0], ['Mineur naturel', 9], ['Dorien', 2], ['Lydien', 7], ['Mixolydien', 5], ['Mineur harmonique', 4], ['Locrien', 11]] as const) {
      await regler(page, { instrument: 'guitar', tonique: r, gamme: nom, mode: 'Intervalles' });
      const { notes } = await lireResume(page);
      const attendu = (h: number) => intervalleDe(notes[0], notes.find((n) => hauteur(n) === h)!);
      const m = await lireManche(diagramme(gammes(page)));
      for (const c of m.cases) expect(c.etiquette, `${nom} corde ${c.corde} case ${c.casee}`).toBe(attendu((ACCORDAGES.guitar[c.corde] + c.casee) % 12));
    }
    await regler(page, { instrument: 'bass4', tonique: 9, gamme: 'Mineur naturel' });
    const etiquettes = new Set((await lireManche(diagramme(gammes(page)))).cases.map((c) => c.etiquette));
    expect([...etiquettes].sort()).toEqual(['1', '2', '4', '5', '♭3', '♭6', '♭7']);
  });

  test('24 cases : le manche est plus long, avec les cases 13 à 24 colorées elles aussi ; 12 cases revient au court @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    await regler(page, { instrument: 'bass4', tonique: 0, gamme: 'Majeur', cases: '24' });
    const m = await lireManche(diagramme(gammes(page)));
    expect(m.cases.map(cle).sort()).toEqual(casesAttendues('bass4', [0, 2, 4, 5, 7, 9, 11], 24));
    expect(Math.max(...m.cases.map((c) => c.casee))).toBeGreaterThan(12);
    await regler(page, { cases: '12' });
    expect(Math.max(...(await lireManche(diagramme(gammes(page)))).cases.map((c) => c.casee))).toBe(12);
  });

  test('la largeur et la hauteur du diagramme se règlent par − et + (jamais en dessous d\'un minimum)', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    const taille = async () => { const w = await diagramme(gammes(page)).getAttribute('width'); const h = await diagramme(gammes(page)).getAttribute('height'); return [Number(w), Number(h)]; };
    const [l0, h0] = await taille();
    await gammes(page).getByTitle('Largeur du diagramme : augmenter').click();
    await expect.poll(async () => (await taille())[0]).toBeGreaterThan(l0);
    await gammes(page).getByTitle('Largeur du diagramme : réduire').click();
    await gammes(page).getByTitle('Largeur du diagramme : réduire').click();
    await expect.poll(async () => (await taille())[0]).toBeLessThan(l0);
    await gammes(page).getByTitle('Hauteur du diagramme : augmenter').click();
    await expect.poll(async () => (await taille())[1]).toBeGreaterThan(h0);
    await gammes(page).getByTitle('Hauteur du diagramme : réduire').click();
    await gammes(page).getByTitle('Hauteur du diagramme : réduire').click();
    await expect.poll(async () => (await taille())[1]).toBeLessThan(h0);
    // le dessin garde toutes ses cases
    expect((await lireManche(diagramme(gammes(page)))).cases.map(cle).sort()).toEqual(casesAttendues('bass4', [0, 2, 4, 5, 7, 9, 11]));
  });

  test('la légende donne « Tonique » et « Note de la gamme » avec deux couleurs différentes', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    await expect(gammes(page).locator('.scales-legend-item')).toHaveText(['Tonique', 'Note de la gamme']);
    const couleurs = await gammes(page).locator('.scales-legend .scales-dot').evaluateAll((l) => l.map((e) => getComputedStyle(e).backgroundColor));
    expect(new Set(couleurs).size).toBe(2);
  });

  test('chaque case du manche porte le bon nombre d\'étiquettes (une par cercle) et les cases à vide sont les cordes à vide de la gamme', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    await regler(page, { instrument: 'guitar', tonique: 9, gamme: 'Pentatonique mineure' });
    const svg = diagramme(gammes(page));
    await expect(svg.locator('circle:not(.fretboard-inlay)')).toHaveCount(await svg.locator('text.fretboard-note-label').count());
    const vides = (await lireManche(svg)).cases.filter((c) => c.casee === 0).map((c) => c.corde).sort();
    expect(vides).toEqual([0, 1, 2, 3, 5]);   // La pentatonique mineure = A C D E G : Mi, La, Ré, Sol, Mi aigu à vide en font partie, le Si (corde 4) non
  });
});

test.describe('Outils : le clavier du piano @outils', () => {
  test('le piano dessine 15 touches blanches ; Do majeur éclaire les blanches seulement, les trois Do en tonique @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    await regler(page, { instrument: 'piano' });
    const touches = await lireClavier(diagramme(gammes(page)));
    expect(touches.filter((t) => t.blanche)).toHaveLength(15);
    expect(touches.filter((t) => t.active).every((t) => t.blanche)).toBe(true);
    expect(touches.filter((t) => t.blanche && t.active)).toHaveLength(15);
    expect(touches.filter((t) => t.racine).map((t) => t.hauteur)).toEqual([0, 0, 0]);
  });

  test('chaque gamme courante éclaire sur le piano exactement les notes de la gamme, sur les deux octaves, dans trois tonalités @critique', async ({ ouvrirAppli }) => {
    test.slow();   // boucle sur beaucoup de gammes : 3 × le délai habituel (WebKit est plus lent)
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    await regler(page, { instrument: 'piano' });
    for (const g of GAMMES.filter((x) => !x.rare)) {
      for (const r of [0, 6, 10]) {
        await regler(page, { tonique: r, gamme: g.nom });
        const hs = g.demi.map((d) => (r + d) % 12);
        const touches = await lireClavier(diagramme(gammes(page)));
        const actives = touches.filter((t) => t.active);
        expect(actives.every((t) => hs.includes(t.hauteur)), `${g.nom} / ${r} : une touche éclairée hors gamme`).toBe(true);
        expect(touches.filter((t) => !t.active).every((t) => !hs.includes(t.hauteur)), `${g.nom} / ${r} : une note de la gamme n'est pas éclairée`).toBe(true);
        expect(touches.filter((t) => t.racine).every((t) => t.hauteur === r), `${g.nom} / ${r} : racine`).toBe(true);
        expect(touches.filter((t) => t.racine).length, `${g.nom} / ${r} : au moins une racine`).toBeGreaterThan(0);
      }
    }
  });

  test('mode « Notes » : les touches blanches éclairées portent leur lettre ; mode « Intervalles » : leurs numéros de degré', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    await regler(page, { instrument: 'piano', mode: 'Notes' });
    const lettres = (await lireClavier(diagramme(gammes(page)))).filter((t) => t.blanche).map((t) => t.etiquette);
    expect(lettres).toEqual(['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'A', 'B', 'C']);
    await regler(page, { mode: 'Intervalles' });
    const degres = (await lireClavier(diagramme(gammes(page)))).filter((t) => t.blanche).map((t) => t.etiquette);
    expect(degres).toEqual(['1', '2', '3', '4', '5', '6', '7', '1', '2', '3', '4', '5', '6', '7', '1']);
  });

  test('changer d\'instrument bascule du clavier au manche et inversement, la gamme restant la même @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    await regler(page, { instrument: 'piano', tonique: 2, gamme: 'Dorien' });
    await expect(gammes(page).locator('.piano-scale-svg')).toBeVisible();
    await expect(gammes(page).locator('.fretboard-svg')).toHaveCount(0);
    await choixInstrument(gammes(page)).selectOption('guitar');
    await expect(gammes(page).locator('.fretboard-svg')).toBeVisible();
    await expect(gammes(page).locator('.piano-scale-svg')).toHaveCount(0);
    expect((await lireResume(page)).titre).toBe('D Dorien');
    // 12 / 24 cases n'ont de sens que sur un manche
    await choixInstrument(gammes(page)).selectOption('piano');
    await expect(gammes(page).getByRole('button', { name: '24', exact: true })).toBeHidden();
  });

  test('le piano, comme le manche, garde l\'ordre des douze noms pour sa tonique : Do♯ / Ré♭ s\'écrit Ré♭ en majeur', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    await regler(page, { instrument: 'piano', tonique: 1, mode: 'Notes' });
    expect((await lireResume(page)).titre).toBe('D♭ Majeur');
    const t = await lireClavier(diagramme(gammes(page)));
    expect(t.filter((x) => x.racine).every((x) => x.hauteur === 1)).toBe(true);
    expect(t.filter((x) => x.racine).map((x) => x.etiquette)).toEqual(['D♭', 'D♭']);   // deux touches noires D♭ sur deux octaves
  });
});
