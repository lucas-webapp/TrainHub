// MODULE « parametres » — ONGLET « Images » : taille d'affichage des captures dans les exercices et dans les sessions (Petite 90 px, Moyenne 150 px, Grande 240 px de haut).
// Réglages propres à l'APPAREIL (`trainhub.imgSize.ex.v1` / `.gs.v1`). Départ : Moyenne dans les exercices, Petite dans les sessions. La hauteur est posée sur la bande de vignettes (`--img-h`) ;
// les images elles-mêmes sont de vraies images PNG rangées dans IndexedDB (le WebKit de Playwright sous Linux refuse les Blob : ENV-FI-01, mesure réelle ignorée là).
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import * as P from './aide-parametres';
import * as F from '../fiche/aide-fiche';
import * as S from '../session/aide-session';
import { rangerOctets } from '../donnees/aide-donnees';

const HAUTEURS: Record<string, number> = { Petite: 90, Moyenne: 150, Grande: 240 };
const IMAGE = F.png('partition.png', [41, 128, 185], 100, 200);   // 100 × 200 px : étroite, pour que la hauteur demandée ne soit jamais bridée par la largeur de l'écran
const metaImage = (id = 'img-1') => ({ id, name: 'partition.png', type: 'image/png', size: IMAGE.buffer.length, addedAt: 1 });

/** La fiche « Gamme » avec une capture déjà rangée (métadonnées dans l'état, octets dans IndexedDB), onglet « Images » ouvert. */
async function ouvrirFicheAvecImage(page: Page, ouvrirAppli: (o?: any) => Promise<Page>, reglages: Record<string, string> = {}, avecOctets = true) {
  await ouvrirAppli({ etat: F.etatFiche([{ titre: 'Gamme', extra: { images: [metaImage()] } }]), reglages });
  if (avecOctets) await rangerOctets(page, 'img-1', IMAGE.buffer, 'image/png');
  if (avecOctets) await page.reload();
  await expect(page.locator('#folder-container')).toBeAttached();
  const f = F.fiche(page, 'Gamme');
  await F.ouvrirOnglet(f, 'Images');
  return f;
}
const bande = (f: import('@playwright/test').Locator) => f.locator('.img-strip').first();
const hauteurDemandee = (f: import('@playwright/test').Locator) => bande(f).evaluate((e) => (e as HTMLElement).style.getPropertyValue('--img-h').trim());

test.describe('Paramètres › Images @parametres', () => {
  test('deux lignes à trois choix chacune ; Moyenne dans les exercices et Petite dans les sessions au départ @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: F.etatFiche(['Gamme']) });
    await P.ouvrirReglages(page, 'Images');
    for (const nom of ['Dans les exercices', 'Dans les sessions']) expect(await P.ligne(page, nom).getByRole('radio').allInnerTexts(), nom).toEqual(['Petite', 'Moyenne', 'Grande']);
    expect(await P.choisi(page, 'Dans les exercices')).toBe('Moyenne');
    expect(await P.choisi(page, 'Dans les sessions')).toBe('Petite');
    expect(await P.memoire(page, P.CLES.imageExercices)).toBeNull();
  });

  test('chaque choix est enregistré pour l\'appareil (pas dans l\'état synchronisé), gardé au rechargement @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: F.etatFiche(['Gamme']) });
    await P.ouvrirReglages(page, 'Images');
    const avant = await page.evaluate(() => localStorage.getItem('trainhub.v1'));
    await P.choix(page, 'Dans les exercices', 'Grande').click();
    await P.choix(page, 'Dans les sessions', 'Moyenne').click();
    expect(await P.memoire(page, P.CLES.imageExercices)).toBe('large');
    expect(await P.memoire(page, P.CLES.imageSessions)).toBe('medium');
    await expect(P.choix(page, 'Dans les exercices', 'Grande')).toHaveAttribute('aria-checked', 'true');
    await expect(P.choix(page, 'Dans les exercices', 'Moyenne')).toHaveAttribute('aria-checked', 'false');
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    await P.ouvrirReglages(page, 'Images');
    expect(await P.choisi(page, 'Dans les exercices')).toBe('Grande');
    expect(await P.choisi(page, 'Dans les sessions')).toBe('Moyenne');
    expect(await page.evaluate(() => localStorage.getItem('trainhub.v1'))).toBe(avant);   // rien n'est écrit dans l'état synchronisé
  });

  test('une valeur inconnue en mémoire retombe sur les tailles de départ', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: F.etatFiche(['Gamme']), reglages: { [P.CLES.imageExercices]: 'geante', [P.CLES.imageSessions]: '' } });
    await P.ouvrirReglages(page, 'Images');
    expect(await P.choisi(page, 'Dans les exercices')).toBe('Moyenne');
    expect(await P.choisi(page, 'Dans les sessions')).toBe('Petite');
  });

  for (const [nom, px] of Object.entries(HAUTEURS)) {
    test(`« Dans les exercices » ${nom} : la bande de vignettes de la fiche demande ${px} px de haut, aussitôt (sans rouvrir la fiche) @critique`, async ({ page, ouvrirAppli }) => {
      const f = await ouvrirFicheAvecImage(page, ouvrirAppli, {}, false);
      await expect(bande(f)).toBeVisible();
      expect(await hauteurDemandee(f)).toBe('150px');   // Moyenne au départ
      await P.ouvrirReglages(page, 'Images');
      await P.choix(page, 'Dans les exercices', nom).click();
      await expect(P.panneau(page)).toBeVisible();
      await expect.poll(() => hauteurDemandee(F.fiche(page, 'Gamme'))).toBe(`${px}px`);
    });
  }

  test('la taille « Grande » ou « Petite » de la fiche se voit sur l\'image décodée : sa hauteur affichée suit le choix @critique', async ({ page, ouvrirAppli, browserName }) => {
    F.sansBlobIndexedDB(test, browserName);
    const f = await ouvrirFicheAvecImage(page, ouvrirAppli);
    const image = f.locator('.img-thumb-btn img').first();
    await expect.poll(() => image.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBe(100);
    const hauteurs: number[] = [];
    await P.ouvrirReglages(page, 'Images');
    for (const nom of ['Petite', 'Moyenne', 'Grande']) {
      await P.choix(page, 'Dans les exercices', nom).click();
      await expect.poll(async () => Math.round((await F.fiche(page, 'Gamme').locator('.img-thumb-btn img').first().boundingBox())?.height ?? 0)).toBe(HAUTEURS[nom]);
      hauteurs.push(HAUTEURS[nom]);
    }
    expect(hauteurs).toEqual([90, 150, 240]);
  });

  test('la taille des exercices retenue est reprise à l\'ouverture d\'une fiche après rechargement', async ({ page, ouvrirAppli }) => {
    const f = await ouvrirFicheAvecImage(page, ouvrirAppli, { [P.CLES.imageExercices]: 'small' }, false);
    expect(await hauteurDemandee(f)).toBe('90px');
  });

  test('« Dans les sessions » : la bande de vignettes du déroulé suit son propre réglage, indépendant de celui des exercices @critique', async ({ page, ouvrirAppli }) => {
    await S.ouvrirAvecHorloge(page, ouvrirAppli, {
      etat: S.etatSession([{ titre: 'Gamme', extra: { images: [metaImage()] } }], [{ nom: 'Grille', exercices: [['Gamme', 5]] }]),
      reglages: { [P.CLES.imageExercices]: 'large' },
    });
    await S.ouvrirSessions(page);
    await S.lancerDepuisListe(page, 'Grille');
    const bandeSession = page.locator('.gs-main .img-strip').first();
    await expect(bandeSession).toBeVisible();
    expect(await bandeSession.evaluate((e) => (e as HTMLElement).style.getPropertyValue('--img-h'))).toBe('90px');   // Petite au départ, malgré « Grande » pour les exercices
  });

  test('« Dans les sessions » Grande : la bande du déroulé passe à 240 px au prochain exercice affiché', async ({ page, ouvrirAppli }) => {
    await S.ouvrirAvecHorloge(page, ouvrirAppli, {
      etat: S.etatSession([{ titre: 'Gamme', extra: { images: [metaImage()] } }], [{ nom: 'Grille', exercices: [['Gamme', 5]] }]),
      reglages: { [P.CLES.imageSessions]: 'large' },
    });
    await S.ouvrirSessions(page);
    await S.lancerDepuisListe(page, 'Grille');
    expect(await page.locator('.gs-main .img-strip').first().evaluate((e) => (e as HTMLElement).style.getPropertyValue('--img-h'))).toBe('240px');
  });
});
