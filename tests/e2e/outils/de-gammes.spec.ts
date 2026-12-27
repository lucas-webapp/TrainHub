// MODULE « outils » — DÉ DE GAMMES (depuis l'outil Gammes et arpèges, bouton dé) : tirage d'une tonalité et d'une gamme, SANS REMISE par dimension (un sac par dé : les 12 tonalités sortent une fois chacune avant
// qu'aucune ne revienne, les 4 gammes de base une fois chacune tous les 4 tirages), réglages (ce qu'on tire, tonalités, gammes possibles), préréglages, historique. Observé le 04/12/2026.
// Le dé d'un EXERCICE (allumer, tirer, retirer) est testé dans le module `fiche` (de.spec.ts).
import { test, expect } from '../support/fixtures';
import { auTelephone, boutonGamme, choixTonique, de, gammes, hauteur, lireCle, lireResume, ongletDe, ouvrirOutil, ouvrirOutils, tirage, tirer, tirerN, CLE_GAMMES, CLE_SAC, GAMMES } from './aide-outils';
import type { Page } from '@playwright/test';

const BASE = ['Majeur', 'Mineur naturel', 'Pentatonique majeure', 'Pentatonique mineure'];
const pop = (page: Page) => page.locator('.harm-pop');
const rubrique = (page: Page, nom: string) => de(page).locator('.dice-rub', { hasText: nom });
async function ouvrirDe(page: Page) { await ouvrirOutil(page, 'gammes'); await gammes(page).locator('.scales-dice-btn').click(); await expect(de(page)).toBeVisible(); }
const decouper = (t: string) => { const [cle, ...reste] = t.split(' · '); return { cle, gamme: reste.join(' · ') }; };
async function reglage(page: Page, nom: string) { await ongletDe(page, 'Réglages').click(); await rubrique(page, nom).click(); await expect(pop(page)).toBeVisible(); }

test.describe('Outils : dé de gammes, tirage @outils', () => {
  test('la fenêtre « Dé de gammes » s\'ouvre sur le bouton dé : trois onglets, aucun tirage, « 48 tirages possibles » @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await expect(de(page).locator('.dice-title')).toHaveText('Dé de gammes');
    await expect(de(page).getByRole('tab')).toHaveText(['Tirage', 'Réglages', 'Préréglages']);
    await expect(ongletDe(page, 'Tirage')).toHaveAttribute('aria-selected', 'true');
    await expect(de(page).locator('.dice-empty-title')).toHaveText('Pas encore de tirage');
    await expect(de(page).locator('.dice-count')).toHaveText('Tire : tonalité, gamme · 48 tirages possibles');
    await expect(tirer(page)).toBeVisible();
  });

  test('« Tirer au sort » : une tonalité et une gamme de base, avec les notes exactes de cette gamme dans cette tonalité @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    for (let i = 0; i < 8; i++) {
      await tirer(page).click();
      const { cle, gamme } = decouper((await tirage(page).innerText()).trim());
      expect(BASE, `tirage ${i} : gamme « ${gamme} »`).toContain(gamme);
      const g = GAMMES.find((x) => x.nom === gamme)!;
      const attendu = g.demi.map((d) => (hauteur(cle) + d) % 12);
      const notes = (await de(page).locator('.dice-card-scale .dice-card-notes').innerText()).trim().split(/\s+/);
      expect(notes.map(hauteur), `${cle} ${gamme}`).toEqual(attendu);
      await expect(de(page).locator('.dice-card-key .dice-card-val')).toHaveText(cle);
    }
  });

  test('le tirage s\'affiche dans l\'outil Gammes : la tonique, la gamme et le résumé « Tirage : … » changent aussitôt @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await tirer(page).click();
    const { cle, gamme } = decouper((await tirage(page).innerText()).trim());
    await expect(boutonGamme(gammes(page))).toHaveText(gamme);
    await expect(choixTonique(gammes(page))).toHaveValue(String(hauteur(cle)));
    await expect(gammes(page).locator('.scales-summary')).toContainText(`Tirage : ${cle} · ${gamme}`);
    expect((await lireResume(page)).titre).toContain(gamme);
    await expect(de(page).locator('.dice-card-scale')).toHaveAttribute('aria-pressed', 'true');
  });

  test('SANS REMISE : sur 12 tirages de suite, les 12 tonalités sortent chacune une fois ; sur 4, les 4 gammes de base ; puis ça recommence @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    const t = (await tirerN(page, 24)).map(decouper);
    for (const bloc of [t.slice(0, 12), t.slice(12, 24)]) expect(new Set(bloc.map((x) => hauteur(x.cle))).size, `tonalités : ${bloc.map((x) => x.cle).join(' ')}`).toBe(12);
    for (let b = 0; b < 6; b++) expect(new Set(t.slice(b * 4, b * 4 + 4).map((x) => x.gamme)).size, `gammes du bloc ${b} : ${t.slice(b * 4, b * 4 + 4).map((x) => x.gamme).join(', ')}`).toBe(4);
  });

  test('le sac est gardé sur l\'appareil : après rechargement au milieu d\'un sac, les tonalités déjà sorties ne reviennent pas @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    const avant = (await tirerN(page, 5)).map((x) => hauteur(decouper(x).cle));
    await expect.poll(async () => JSON.stringify(await lireCle(page, CLE_SAC))).toContain('"bag"');
    await page.reload();
    await ouvrirDe(page);
    const apres = (await tirerN(page, 7)).map((x) => hauteur(decouper(x).cle));
    expect(new Set([...avant, ...apres]).size, `5 + 7 tirages : ${[...avant, ...apres].join(' ')}`).toBe(12);
  });

  test('l\'historique « Derniers tirages » garde les tirages du plus récent au plus ancien (12 au plus) ; « Effacer » le vide', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    const t = await tirerN(page, 14);
    const items = de(page).locator('.dice-hist .dice-hist-item');
    await expect(items).toHaveCount(12);
    expect((await items.allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim())).toEqual(t.slice(1, 13).reverse());   // l'historique garde les tirages PRÉCÉDENTS (le dernier est affiché au-dessus), 12 au plus
    await de(page).locator('.dice-hist').getByRole('button', { name: 'Effacer' }).click();
    await expect(items).toHaveCount(0);
  });

  test('cliquer un tirage de l\'historique le remet dans l\'outil Gammes', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    const t = await tirerN(page, 3);
    await de(page).locator('.dice-hist .dice-hist-item').last().click();
    const { cle, gamme } = decouper(t[0]);
    await expect(boutonGamme(gammes(page))).toHaveText(gamme);
    await expect(choixTonique(gammes(page))).toHaveValue(String(hauteur(cle)));
  });

  test('la gamme tirée est sur le manche : aussitôt sur ordinateur, par « Voir sur le manche » (qui ferme le dé) au téléphone', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await tirer(page).click();
    const { cle, gamme } = decouper((await tirage(page).innerText()).trim());
    const voir = de(page).getByRole('button', { name: 'Voir sur le manche' });
    if (auTelephone(page)) { await voir.click(); await expect(de(page)).toBeHidden(); }
    else await expect(voir, 'déjà affichée : le bouton ne ferait rien').toBeHidden();
    await expect(gammes(page)).toBeVisible();
    await expect(boutonGamme(gammes(page))).toHaveText(gamme);
    expect((await lireResume(page)).titre).toBe(`${cle} ${gamme}`.replace(/^(\S+) /, '$1 '));
  });

  test('le dé se ferme par ✕ ou Échap, et l\'outil Gammes reste ouvert dessous @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await de(page).getByRole('button', { name: 'Fermer' }).click();
    await expect(de(page)).toBeHidden();
    await expect(gammes(page)).toBeVisible();
    await gammes(page).locator('.scales-dice-btn').click();
    await expect(de(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(de(page)).toBeHidden();
  });
});

test.describe('Outils : dé de gammes, réglages et préréglages @outils', () => {
  test('« Ce qu\'on tire au sort » : décocher « Gamme » ne tire plus que la tonalité (12 tirages possibles) @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await reglage(page, 'Ce qu\'on tire au sort');
    await expect(pop(page)).toContainText('Tonalité');
    await expect(pop(page)).toContainText('12 choix');
    await expect(pop(page)).toContainText('Mode');
    await expect(pop(page)).toContainText('Notes à jouer');
    await pop(page).getByText('Gamme', { exact: true }).click();
    await pop(page).getByRole('button', { name: 'OK' }).click();
    await expect(rubrique(page, 'Ce qu\'on tire au sort')).toContainText('Tonalité');
    await expect(rubrique(page, 'Ce qu\'on tire au sort')).not.toContainText('Gamme');
    await ongletDe(page, 'Tirage').click();
    await expect(de(page).locator('.dice-count')).toHaveText('Tire : tonalité · 12 tirages possibles');
    await tirer(page).click();
    await expect(tirage(page)).toHaveText(/^[A-G][♯♭]?(\/[A-G][♯♭])?$/);   // une touche noire s'écrit « A♯/B♭ »
  });

  test('« Tonalités possibles » : « Aucune » puis Do seul ; chaque tirage est alors en Do (4 tirages possibles) @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await reglage(page, 'Tonalités possibles');
    await pop(page).getByRole('button', { name: 'Aucune' }).click();
    await pop(page).getByRole('button', { name: 'C', exact: true }).click();
    await pop(page).getByRole('button', { name: 'OK' }).click();
    await expect(rubrique(page, 'Tonalités possibles')).toContainText('1 sur 12');
    await ongletDe(page, 'Tirage').click();
    await expect(de(page).locator('.dice-count')).toHaveText('Tire : tonalité, gamme · 4 tirages possibles');
    for (const t of await tirerN(page, 8)) expect(t).toMatch(/^C · /);
  });

  test('« Tonalités possibles » : « Naturelles » ne garde que les 7 notes sans altération ; « Toutes » rend les 12', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await reglage(page, 'Tonalités possibles');
    await pop(page).getByRole('button', { name: 'Naturelles' }).click();
    await pop(page).getByRole('button', { name: 'OK' }).click();
    await expect(rubrique(page, 'Tonalités possibles')).toContainText('7 sur 12');
    await ongletDe(page, 'Tirage').click();
    for (const t of await tirerN(page, 14)) expect(t).toMatch(/^[A-G] · /);
    await ongletDe(page, 'Réglages').click();
    await rubrique(page, 'Tonalités possibles').click();
    await pop(page).getByRole('button', { name: 'Toutes' }).click();
    await pop(page).getByRole('button', { name: 'OK' }).click();
    await expect(rubrique(page, 'Tonalités possibles')).toContainText('12 sur 12');
  });

  test('« Gammes possibles » : « Aucun » puis Majeur seul ; tous les tirages sont en majeur @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await reglage(page, 'Gammes possibles');
    await expect(pop(page)).toContainText('4 cochées');
    await pop(page).getByRole('button', { name: 'Aucun' }).click();
    await pop(page).getByText('Majeur', { exact: true }).click();
    await pop(page).getByRole('button', { name: 'OK' }).click();
    await expect(rubrique(page, 'Gammes possibles')).toContainText('1 gamme');
    await ongletDe(page, 'Tirage').click();
    await expect(de(page).locator('.dice-count')).toHaveText('Tire : tonalité, gamme · 12 tirages possibles');
    for (const t of await tirerN(page, 12)) expect(t).toMatch(/ · Majeur$/);
  });

  test('« Gammes possibles » : « ▸ Plus de gammes » propose le reste de la liste, et une gamme rare cochée peut sortir', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await reglage(page, 'Gammes possibles');
    await pop(page).getByRole('button', { name: 'Aucun' }).click();
    await pop(page).getByText('▸ Plus de gammes').click();
    await pop(page).getByText('Blues mineur', { exact: true }).click();
    await pop(page).getByRole('button', { name: 'OK' }).click();
    await ongletDe(page, 'Tirage').click();
    for (const t of await tirerN(page, 3)) expect(t).toMatch(/ · Blues mineur$/);
  });

  test('ajouter les modes : le dé tire aussi un mode (7 faces), sans remise sur sept tirages', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await reglage(page, 'Ce qu\'on tire au sort');
    await pop(page).getByText('Mode', { exact: true }).click();
    await pop(page).getByRole('button', { name: 'OK' }).click();
    await expect(rubrique(page, 'Ce qu\'on tire au sort')).toContainText('Mode');
    // sans « Majeur » ni « Mineur naturel » : aucun mode ne peut faire doublon avec la gamme, les sept sortent donc toujours chacun une fois
    await reglage(page, 'Gammes possibles');
    for (const g of ['Majeur', 'Mineur naturel']) await pop(page).getByText(g, { exact: true }).click();
    await pop(page).getByRole('button', { name: 'OK' }).click();
    await ongletDe(page, 'Tirage').click();
    await expect(de(page).locator('.dice-count')).toContainText('tonalité, gamme, mode');
    const modes: string[] = [];   // sur une touche noire le nom du mode est précédé de la note (« C♯ Locrien »)
    const carte = de(page).locator('.dice-card-mode .dice-card-val');
    for (let i = 0; i < 7; i++) {
      const avant = i === 0 ? null : await carte.innerText();
      await tirer(page).click();
      if (avant !== null) await expect.poll(() => carte.innerText()).not.toBe(avant);   // le tirage suivant remplace le texte (jamais deux fois le même d'affilée : sans remise)
      modes.push((await carte.innerText()).trim().replace(/^[A-G][♯♭]?\s+/, ''));
    }
    expect(new Set(modes).size).toBe(7);
    expect([...modes].sort()).toEqual(['Dorien', 'Locrien', 'Lydien', 'Mixolydien', 'Phrygien', 'Ionien', 'Éolien'].sort());
  });

  test('les cinq préréglages fournis sont là ; en cliquer un le charge sans tirer ; la liste du Tirage l\'annonce @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await ongletDe(page, 'Préréglages').click();
    await expect(de(page).locator('.dp-chip')).toContainText(['Gammes de base', 'Modes du majeur', 'Tétrades modes', 'Mineur harmonique', 'Routine complète']);
    await expect(de(page).locator('.dp-chip')).toHaveCount(5);
    await de(page).locator('.dp-chip', { hasText: 'Mineur harmonique' }).click();
    await ongletDe(page, 'Tirage').click();
    await expect(de(page).locator('.dice-count')).toHaveText('Tire : tonalité, gamme · 12 tirages possibles');
    await expect(de(page).locator('.dice-empty-title')).toBeVisible();
    await expect(de(page).getByLabel('Préréglage')).toHaveValue(/\S/);
    await expect(de(page).getByLabel('Préréglage').locator('option:checked')).toHaveText('Mineur harmonique');
    await tirer(page).click();
    await expect(tirage(page)).toHaveText(/^[A-G][♯♭]? · Mineur harmonique$/);
  });

  test('« Enregistrer sous… » crée son préréglage ; modifier ensuite le réglage affiche « modifié » @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await reglage(page, 'Tonalités possibles');
    await pop(page).getByRole('button', { name: 'Aucune' }).click();
    await pop(page).getByRole('button', { name: 'G', exact: true }).click();
    await pop(page).getByRole('button', { name: 'OK' }).click();
    await de(page).getByRole('button', { name: 'Enregistrer sous…' }).click();
    const d = page.locator('.app-dialog');
    await d.getByRole('textbox').fill('Sol seulement');
    await d.getByRole('button', { name: /^(OK|Enregistrer)$/ }).click();
    await ongletDe(page, 'Préréglages').click();
    await expect(de(page).locator('.dp-chip', { hasText: 'Sol seulement' })).toBeVisible();
    await expect(de(page).locator('.dp-chip')).toHaveCount(6);
    await ongletDe(page, 'Tirage').click();
    await expect(de(page).getByLabel('Préréglage').locator('option:checked')).toHaveText('Sol seulement');
    await expect(de(page).locator('.dice-preset-row .dp-badge')).toBeHidden();
    await ongletDe(page, 'Réglages').click();
    await rubrique(page, 'Tonalités possibles').click();
    await pop(page).getByRole('button', { name: 'D', exact: true }).click();
    await pop(page).getByRole('button', { name: 'OK' }).click();
    await ongletDe(page, 'Tirage').click();
    await expect(de(page).locator('.dice-preset-row .dp-badge')).toBeVisible();
  });

  test('les réglages du dé sont gardés après rechargement (trainhub.scalesPrefs.v1)', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await reglage(page, 'Tonalités possibles');
    await pop(page).getByRole('button', { name: 'Aucune' }).click();
    await pop(page).getByRole('button', { name: 'E', exact: true }).click();
    await pop(page).getByRole('button', { name: 'OK' }).click();
    await expect.poll(async () => (await lireCle(page, CLE_GAMMES)).dice.cfg.key.filter(Boolean).length).toBe(1);
    await page.reload();
    await ouvrirDe(page);
    await ongletDe(page, 'Réglages').click();
    await expect(rubrique(page, 'Tonalités possibles')).toContainText('1 sur 12');
  });
});
