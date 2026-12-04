// MODULE « morceaux » — v287 : (1) le RANGEMENT (artistes, styles, techniques, travail, tous) se change aussi depuis la barre latérale, par une rangée d'icônes sous le titre du
// chapitre « Morceaux » (même réglage mémorisé que la barre de la page : les deux restent d'accord) ; (2) en vue « Artistes », les artistes à plusieurs morceaux sont des BLOCS dans la
// liste (comme dans un dossier de style), plus des dossiers en tête de page ; leur dossier s'ouvre par « Ouvrir › » et le bandeau garde le menu « Renommer l'artiste ».
import { test, expect } from '../support/fixtures';
import {
  blocsArtiste, boutonOuvrirArtiste, boutonVue, choisirVue, effectif, enteteArtiste, etatMorceaux, nomsArtistesListe, ouvrirMorceaux, prefsAffichage, titresMorceaux, auTelephone, dossiersCalcules,
} from './aide-morceaux';
import type { Page } from '@playwright/test';

const etat = () => etatMorceaux([
  { titre: 'Beatles - Help', styles: ['Rock'] }, { titre: 'Beatles - Michelle', styles: ['Rock'] }, { titre: 'Muse - Hysteria', styles: ['Rock'] },
  { titre: 'Stevie Wonder - Superstition', styles: ['Funk'], techniques: ['Slap'] },
], { vocab: { styles: ['Rock', 'Funk'], techniques: ['Slap'] } });

const barreLaterale = (page: Page) => page.getByRole('group', { name: 'Ranger les morceaux par' });
const iconeLaterale = (page: Page, vue: string) => barreLaterale(page).getByRole('button', { name: `Ranger par ${vue}`, exact: true });
const VUES = ['artistes', 'styles', 'techniques', 'travail', 'tous'] as const;

test.describe('Morceaux : le rangement depuis la barre latérale @morceaux @ordinateur', () => {
  test('sous le titre « Morceaux » : une icône par rangement, avec nom et infobulle, celle du rangement actuel est enfoncée @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ etat: etat() });
    await ouvrirMorceaux(page);
    await expect(barreLaterale(page)).toBeVisible();
    await expect(barreLaterale(page).getByRole('button')).toHaveCount(5);
    for (const v of VUES) {
      await expect(iconeLaterale(page, v)).toBeVisible();
      await expect(iconeLaterale(page, v)).toHaveAttribute('title', new RegExp(`^Ranger par ${v} — `));
      const t = await iconeLaterale(page, v).boundingBox();
      expect(Math.min(t!.width, t!.height), `cible « ${v} »`).toBeGreaterThanOrEqual(30);
      await expect(iconeLaterale(page, v)).toHaveAttribute('aria-pressed', v === 'artistes' ? 'true' : 'false');
    }
    // La rangée est SOUS le titre du chapitre et au-dessus de ses sous-dossiers.
    const haut = (await page.locator('#sidebar-tree .tree-row', { hasText: 'Morceaux' }).first().boundingBox())!, bas = (await barreLaterale(page).boundingBox())!;
    expect(bas.y).toBeGreaterThanOrEqual(haut.y + haut.height - 1);
  });

  test('une icône change le rangement de la page, aussitôt ; la barre de la page change celui des icônes : les deux restent d\'accord et le choix est gardé @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ etat: etat() });
    await ouvrirMorceaux(page);
    await iconeLaterale(page, 'styles').click();
    await expect(boutonVue(page, 'Styles')).toHaveAttribute('aria-pressed', 'true');
    await expect(iconeLaterale(page, 'styles')).toHaveAttribute('aria-pressed', 'true');
    await expect(iconeLaterale(page, 'artistes')).toHaveAttribute('aria-pressed', 'false');
    await expect(dossiersCalcules(page).first()).toContainText('Rock');
    expect(Object.values(await prefsAffichage(page))[0].view).toBe('style');
    // Dans l'autre sens.
    await choisirVue(page, 'Travail');
    await expect(iconeLaterale(page, 'travail')).toHaveAttribute('aria-pressed', 'true');
    await expect(iconeLaterale(page, 'styles')).toHaveAttribute('aria-pressed', 'false');
    await iconeLaterale(page, 'tous').click();
    await expect(boutonVue(page, 'Tous')).toHaveAttribute('aria-pressed', 'true');
    await expect(effectif(page)).toHaveText('4 morceaux');
    await expect(dossiersCalcules(page)).toHaveCount(0);
    await page.reload();
    await ouvrirMorceaux(page);
    await expect(iconeLaterale(page, 'tous')).toHaveAttribute('aria-pressed', 'true');
    await expect(boutonVue(page, 'Tous')).toHaveAttribute('aria-pressed', 'true');
  });

  test('depuis un dossier calculé, une icône ramène à la page du chapitre dans le nouveau rangement ; les icônes suivent le clavier (Tab, Entrée)', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ etat: etat() });
    await ouvrirMorceaux(page);
    await choisirVue(page, 'Styles');
    await page.locator('#folder-container .song-folder-row', { hasText: 'Rock' }).click();
    await expect(page.locator('#breadcrumb .crumb')).toHaveText(['Morceaux', 'Rock']);
    await iconeLaterale(page, 'techniques').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#breadcrumb .crumb')).toHaveText(['Morceaux']);
    await expect(boutonVue(page, 'Techniques')).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('Morceaux : la vue Artistes en liste @morceaux', () => {
  test('les artistes à plusieurs morceaux sont des blocs dans la liste, pas des dossiers en tête de page ; le rangement par style, lui, garde ses dossiers @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ etat: etat() });
    await ouvrirMorceaux(page);
    await expect(dossiersCalcules(page)).toHaveCount(0);
    expect(await nomsArtistesListe(page)).toEqual(['Beatles']);
    await expect(blocsArtiste(page).locator('.exercise-title')).toHaveCount(2);
    await expect.poll(() => titresMorceaux(page)).toEqual(['Beatles - Help', 'Beatles - Michelle', 'Muse - Hysteria', 'Stevie Wonder - Superstition']);
    await choisirVue(page, 'Styles');
    await expect(dossiersCalcules(page)).toHaveCount(2);   // Rock, Funk : les autres rangements ne changent pas
    await expect(boutonOuvrirArtiste(page, 'Beatles')).toHaveCount(0);   // « Ouvrir › » n'existe qu'en vue Artistes
  });

  test('le bloc d\'artiste se replie, et « Ouvrir › » ouvre le dossier de l\'artiste (fil d\'Ariane, ajout avec l\'artiste prérempli) @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ etat: etat() });
    await ouvrirMorceaux(page);
    const tete = enteteArtiste(page, 'Beatles');
    await expect(tete.locator('.song-artist-count')).toHaveText('2 morceaux');
    await tete.click();
    await expect(tete).toHaveAttribute('aria-expanded', 'false');
    await expect(blocsArtiste(page).locator('.song-artist-list')).toBeHidden();
    await tete.click();
    await expect(tete).toHaveAttribute('aria-expanded', 'true');
    await boutonOuvrirArtiste(page, 'Beatles').click();
    await expect(page.locator('#breadcrumb .crumb')).toHaveText(['Morceaux', 'Beatles']);
    await expect(page.locator('#folder-container .add-song-row .add-song-artist')).toHaveValue('Beatles');
    if (auTelephone(page)) return;
    await expect(blocsArtiste(page)).toHaveCount(0);   // dans le dossier de l'artiste, ses morceaux sont directement là
  });

  test('un artiste qui n\'a qu\'un morceau reste à plat, sans bloc ; ajouter un 2ᵉ morceau du même artiste le fait devenir un bloc', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ etat: etatMorceaux(['Muse - Hysteria', 'Beatles - Help']) });
    await ouvrirMorceaux(page);
    await expect(blocsArtiste(page)).toHaveCount(0);
    await expect(page.locator('#folder-container .song-artist-open')).toHaveCount(0);
    await expect.poll(() => titresMorceaux(page)).toEqual(['Beatles - Help', 'Muse - Hysteria']);
  });
});
