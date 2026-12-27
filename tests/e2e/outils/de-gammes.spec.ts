// MODULE « outils » — DÉ DE GAMMES (depuis l'outil Gammes et arpèges, bouton dé) : tirage d'une tonalité et d'une gamme, SANS REMISE par dimension (un sac par dé : les 12 tonalités sortent une fois chacune avant
// qu'aucune ne revienne, les 4 gammes de base une fois chacune tous les 4 tirages), choix (tonalités, gammes ou modes, notes à jouer), préréglages, historique. Observé le 04/12/2026 ; refait en v308 (27/12/2026) : deux onglets, une gamme OU un mode, « Garder », le tour restant.
// Le dé d'un EXERCICE (allumer, tirer, retirer) est testé dans le module `fiche` (de.spec.ts).
import { test, expect } from '../support/fixtures';
import {
  auTelephone, boutonGamme, caseDe, choixTonique, de, gammes, groupeDe, hauteur, interrupteurDe, lireCle, lireResume, ongletChoix, ongletDe, ouvrirChoix, ouvrirOutil, ouvrirOutils, prereglageDe, resumeChoix, tirage, tirer, tirerN,
  CLE_GAMMES, CLE_SAC, GAMMES,
} from './aide-outils';
import type { Page } from '@playwright/test';

const BASE = ['Majeur', 'Mineur naturel', 'Pentatonique majeure', 'Pentatonique mineure'];
async function ouvrirDe(page: Page) { await ouvrirOutil(page, 'gammes'); await gammes(page).locator('.scales-dice-btn').click(); await expect(de(page)).toBeVisible(); }
const decouper = (t: string) => { const [cle, ...reste] = t.split(' · '); return { cle, gamme: reste.join(' · ') }; };
const bouton = (page: Page, nom: string) => de(page).getByRole('button', { name: nom, exact: true });

test.describe('Outils : dé de gammes, tirage @outils', () => {
  test('la fenêtre « Dé de gammes » s\'ouvre sur le bouton dé : deux onglets, aucun tirage, ce que le dé va tirer @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await expect(de(page).locator('.dice-title')).toHaveText('Dé de gammes');
    await expect(de(page).locator('.dice-views').getByRole('tab')).toHaveText(['Tirage', 'Choix']);
    await expect(ongletDe(page, 'Tirage')).toHaveAttribute('aria-selected', 'true');
    await expect(de(page).locator('.dice-empty-title')).toHaveText('Pas encore de tirage');
    await expect(de(page).locator('.dice-empty-list li')).toHaveText(['une tonalité', 'une gamme ou un mode']);
    await expect(resumeChoix(page)).toContainText('Gammes de base');
    await expect(resumeChoix(page)).toContainText('12 tonalités · 4 gammes');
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

test.describe('Outils : dé de gammes, « Choix » @outils', () => {
  test('un onglet par dé, avec son nombre de choix ; éteindre « Gamme ou mode » ne tire plus que la tonalité @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await ouvrirChoix(page, 'Tonalité');
    await expect(de(page).locator('.dice-par').getByRole('tab')).toHaveText([/^Tonalité\s*12 sur 12$/, /^Gamme ou mode\s*4 choix$/, /^Notes à jouer\s*non tiré$/]);
    await ongletChoix(page, 'Gamme ou mode').click();
    await expect(interrupteurDe(page)).toHaveAttribute('aria-checked', 'true');
    await interrupteurDe(page).click();
    await expect(interrupteurDe(page)).toHaveAttribute('aria-checked', 'false');
    await expect(ongletChoix(page, 'Gamme ou mode')).toContainText('non tiré');
    await tirer(page).click();
    await expect(tirage(page)).toHaveText(/^[A-G][♯♭]?(\/[A-G][♯♭])?$/);   // une touche noire s'écrit « A♯/B♭ »
    // rallumer retrouve les choix d'avant
    await ouvrirChoix(page, 'Gamme ou mode');
    await interrupteurDe(page).click();
    await expect(ongletChoix(page, 'Gamme ou mode')).toContainText('4 choix');
  });

  test('« Tonalité » : « Aucune » bloque le tirage et le dit ; puis Do seul, et chaque tirage est en Do @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await ouvrirChoix(page, 'Tonalité');
    await bouton(page, 'Aucune').click();
    await expect(tirer(page)).toBeDisabled();
    await expect(de(page).locator('.dice-msg')).toHaveText('« Tonalité » : coche au moins un choix.');
    await caseDe(page, 'C').click();
    await expect(tirer(page)).toBeEnabled();
    await expect(de(page).locator('.dice-msg')).toBeHidden();
    await expect(ongletChoix(page, 'Tonalité')).toContainText('1 sur 12');
    for (const t of await tirerN(page, 8)) expect(t).toMatch(/^C · /);
  });

  test('« Tonalité » : « Naturelles » ne garde que les 7 notes sans altération ; « Toutes » rend les 12', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await ouvrirChoix(page, 'Tonalité');
    await bouton(page, 'Naturelles').click();
    await expect(ongletChoix(page, 'Tonalité')).toContainText('7 sur 12');
    for (const t of await tirerN(page, 14)) expect(t).toMatch(/^[A-G] · /);
    await ouvrirChoix(page, 'Tonalité');
    await bouton(page, 'Toutes').click();
    await expect(ongletChoix(page, 'Tonalité')).toContainText('12 sur 12');
  });

  test('« Gamme ou mode » : ne garder que Majeur ; tous les tirages sont en majeur @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await ouvrirChoix(page, 'Gamme ou mode');
    await groupeDe(page, 'Gammes').click();   // tout décoché
    await expect(ongletChoix(page, 'Gamme ou mode')).toContainText('0 choix');
    await caseDe(page, 'Majeur (ionien)').click();
    await expect(groupeDe(page, 'Gammes')).toHaveAttribute('aria-checked', 'mixed');
    await expect(ongletChoix(page, 'Gamme ou mode')).toContainText('1 choix');
    for (const t of await tirerN(page, 12)) expect(t).toMatch(/ · Majeur$/);
  });

  test('un groupe fermé s\'ouvre et se referme ; une gamme rare cochée peut sortir', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await ouvrirChoix(page, 'Gamme ou mode');
    await groupeDe(page, 'Gammes').click();
    await expect(caseDe(page, 'Blues mineur')).toBeHidden();
    await de(page).getByRole('button', { name: /^Blues/ }).click();
    await caseDe(page, 'Blues mineur').click();
    for (const t of await tirerN(page, 3)) expect(t).toMatch(/ · Blues mineur$/);
  });

  test('« Modes du majeur » : les sept modes sortent chacun une fois en sept tirages, sous leur nom de mode', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await ongletDe(page, 'Choix').click();
    await prereglageDe(page, 'Modes du majeur').click();
    await expect(ongletChoix(page, 'Gamme ou mode')).toContainText('7 choix');
    const modes = (await tirerN(page, 7)).map((t) => decouper(t).gamme);
    expect([...modes].sort()).toEqual(['Dorien', 'Locrien', 'Lydien', 'Mixolydien', 'Phrygien', 'Ionien', 'Éolien'].sort());
    await expect(de(page).locator('.dice-card-mode .dice-card-name')).toHaveText('Mode');
  });

  test('les cinq préréglages fournis sont là ; en toucher un le charge sans tirer ; le Tirage l\'annonce @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await ongletDe(page, 'Choix').click();
    await expect(de(page).locator('.dp-chip')).toHaveText(['Gammes de base', 'Modes du majeur', 'Tétrades modes', 'Mineur harmonique', 'Routine complète']);
    await expect(prereglageDe(page, 'Gammes de base')).toHaveAttribute('aria-pressed', 'true');
    await prereglageDe(page, 'Mineur harmonique').click();
    await expect(prereglageDe(page, 'Mineur harmonique')).toHaveAttribute('aria-pressed', 'true');
    await expect(de(page).locator('.dp-state')).toHaveText('12 tonalités · Mineur harmonique');
    await ongletDe(page, 'Tirage').click();
    await expect(de(page).locator('.dice-empty-title')).toBeVisible();
    await expect(resumeChoix(page)).toContainText('Mineur harmonique');
    await tirer(page).click();
    await expect(tirage(page)).toHaveText(/^[A-G][♯♭]? · Mineur harmonique$/);
  });

  test('modifier un préréglage : « modifié », « Revenir » l\'annule, « Enregistrer » le remplace @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await ouvrirChoix(page, 'Tonalité');
    await prereglageDe(page, 'Modes du majeur').click();
    const etat = de(page).locator('.dp-state');
    await caseDe(page, 'C').click();
    await expect(etat).toContainText('« Modes du majeur », modifié');
    await caseDe(page, 'C').click();   // recocher : ce n'est plus modifié
    await expect(etat).not.toContainText('modifié');
    await caseDe(page, 'C').click();
    await etat.getByRole('button', { name: 'Revenir' }).click();
    await expect(etat).not.toContainText('modifié');
    await expect(ongletChoix(page, 'Tonalité')).toContainText('12 sur 12');
    await caseDe(page, 'C').click();
    await etat.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await expect(etat).not.toContainText('modifié');
    await prereglageDe(page, 'Gammes de base').click();
    await prereglageDe(page, 'Modes du majeur').click();
    await expect(ongletChoix(page, 'Tonalité')).toContainText('11 sur 12');
  });

  test('« Enregistrer comme nouveau préréglage… » crée le sien ; il se renomme, se duplique et se supprime depuis « ⋯ » @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await ouvrirChoix(page, 'Tonalité');
    await bouton(page, 'Aucune').click();
    await caseDe(page, 'G').click();
    const plus = de(page).getByRole('button', { name: 'Actions sur les préréglages' }), action = (n: string) => page.getByRole('menu').getByText(n, { exact: true }), dialogue = page.locator('.app-dialog');
    await plus.click();
    await action('Enregistrer comme nouveau préréglage…').click();
    await dialogue.getByRole('textbox').fill('Sol seulement');
    await dialogue.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await expect(prereglageDe(page, 'Sol seulement')).toHaveAttribute('aria-pressed', 'true');
    await expect(de(page).locator('.dp-chip')).toHaveCount(6);
    await plus.click();
    await action('Renommer « Sol seulement »…').click();
    await dialogue.getByRole('textbox').fill('Sol');
    await dialogue.getByRole('button', { name: 'Renommer', exact: true }).click();
    await expect(prereglageDe(page, 'Sol')).toBeVisible();
    await plus.click();
    await action('Dupliquer « Sol »').click();
    await expect(prereglageDe(page, 'Sol \\(copie\\)')).toBeVisible();
    await plus.click();
    await action('Supprimer « Sol »…').click();
    await page.getByRole('dialog', { name: 'Supprimer « Sol » ?' }).getByRole('button', { name: 'Supprimer' }).click();
    await expect(prereglageDe(page, 'Sol')).toHaveCount(0);
    await expect(de(page).locator('.dp-chip')).toHaveCount(6);
  });

  test('les choix du dé sont gardés après rechargement (trainhub.scalesPrefs.v1)', async ({ ouvrirAppli }) => {
    const page = await ouvrirOutils(ouvrirAppli);
    await ouvrirDe(page);
    await ouvrirChoix(page, 'Tonalité');
    await bouton(page, 'Aucune').click();
    await caseDe(page, 'E').click();
    await expect.poll(async () => (await lireCle(page, CLE_GAMMES)).dice.cfg.key.filter(Boolean).length).toBe(1);
    await page.reload();
    await ouvrirDe(page);
    await expect(resumeChoix(page)).toContainText('E · 4 gammes');
    await ongletDe(page, 'Choix').click();
    await expect(ongletChoix(page, 'Tonalité')).toContainText('1 sur 12');
  });
});
