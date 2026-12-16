// MODULE « parametres » — LE PANNEAU : ouverture, fermeture, sept onglets et leur contenu, onglet retenu, ordre des onglets (souris), place et taille de la fenêtre.
// Voir l'en-tête de aide-parametres.ts pour le vocabulaire.
import { test, expect } from '../support/fixtures';
import * as P from './aide-parametres';
import { glisser } from '../bibliotheque/aide-bibliotheque';

// Ce que chaque onglet propose (cartes, puis lignes), observé en boîte noire. Les réglages ne sont PAS tous testés ici : ce tableau garantit surtout qu'aucun n'a disparu.
const INVENTAIRE: Array<{ onglet: P.Onglet; cartes: string[]; lignes: string[] }> = [
  { onglet: 'Affichage', cartes: ['Thème', 'Halos', 'Effet verre', 'Couleurs des chapitres', 'Texte et densité', 'Disposition', 'Gammes et tirage au sort'],
    lignes: ['Apparence', 'Style du halo', 'Verre dépoli', 'Couleur du fond', 'Taille du texte des dossiers', "Nombre d'exercices par sous-dossier", "Densité de l'interface", 'Écran principal', 'Nom des notes'] },
  { onglet: 'Métronome', cartes: ['Fenêtre', 'Son', 'Cadran', 'Volet épinglé', 'Dépannage'],
    lignes: ['Position', 'Taille', 'Son du clic', 'Pas des gros boutons', "Suivre l'exercice ouvert", 'Bouée audio (essai)', 'Son de secours', 'Tester le son', 'Journal du son'] },
  { onglet: 'Sessions', cartes: ['Nouvel exercice', 'Chrono de session', "Alerte de fin d'exercice"],
    lignes: ['Durée par défaut', 'Petite fenêtre', 'Pause en arrière-plan', 'Prévenir avant la fin', 'Son'] },
  { onglet: 'Vidéos', cartes: ['Lecteur YouTube'], lignes: ['Barres de réglage', 'Volume de départ', 'Journal des vidéos'] },
  { onglet: 'Images', cartes: ["Taille d'affichage"], lignes: ['Dans les exercices', 'Dans les sessions'] },
  { onglet: 'Données', cartes: ['Espace de stockage', 'Sauvegarde', 'Images'],
    lignes: ['Plafond de TrainHub', "Fichiers de l'application", 'Sauvegardes de secours', 'Exporter', 'Importer', 'Réimporter des images…'] },
  { onglet: 'Avancé', cartes: ['Chrono libre', 'Écran'], lignes: ['Départ du décompte', 'Pause automatique', 'Autre exercice en pause', "Garder l'écran allumé"] },
];

test.describe('Paramètres : le panneau @parametres', () => {
  test('le bouton « Paramètres » ouvre le panneau : titre, ampoule, sept onglets dans l\'ordre, le premier ouvert @smoke @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await expect(P.panneau(page)).toBeHidden();
    await P.ouvrirReglages(page);
    await expect(P.panneau(page).locator('.backups-title').first()).toHaveText('Paramètres');
    await expect(P.ampoule(page)).toBeVisible();
    expect(await P.panneau(page).getByRole('tab').allInnerTexts()).toEqual([...P.ONGLETS]);
    await expect(P.onglet(page, 'Affichage')).toHaveAttribute('aria-selected', 'true');
    for (const n of P.ONGLETS.slice(1)) await expect(P.onglet(page, n)).toHaveAttribute('aria-selected', 'false');
    await expect(P.pageOuverte(page)).toHaveCount(1);   // un seul onglet est affiché à la fois
    await expect(P.pageOuverte(page).getByText('Thème', { exact: true })).toBeVisible();
  });

  for (const { onglet, cartes, lignes } of INVENTAIRE) {
    test(`onglet « ${onglet} » : ses cartes et ses lignes sont toutes là @critique`, async ({ page, ouvrirAppli }) => {
      await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
      await P.ouvrirReglages(page, onglet);
      expect(await P.cartes(page)).toEqual(cartes);
      expect(await P.nomsDesLignes(page)).toEqual(lignes);
      await expect(P.onglet(page, onglet)).toHaveAttribute('aria-selected', 'true');
      for (const autre of P.ONGLETS.filter((n) => n !== onglet)) await expect(P.onglet(page, autre)).toHaveAttribute('aria-selected', 'false');
    });
  }

  test('chaque onglet montre SA page et seulement la sienne (un tabpanel visible, les six autres cachés)', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page);
    for (const n of P.ONGLETS) {
      await P.onglet(page, n).click();
      await expect(P.onglet(page, n)).toHaveAttribute('aria-selected', 'true');
      await expect(P.pageOuverte(page)).toHaveCount(1);
      await expect(P.panneau(page).locator('.settings-page:not([hidden])')).toHaveCount(1);
      await expect(P.panneau(page).locator('.settings-page')).toHaveCount(7);
    }
  });

  test('« Fermer » et Échap referment le panneau, et la page retrouve son défilement @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page);
    await expect(page.locator('html')).toHaveClass(/modal-open/);
    await P.fermerReglages(page);
    await expect(page.locator('html')).not.toHaveClass(/modal-open/);
    await P.ouvrirReglages(page);
    await page.keyboard.press('Escape');
    await expect(P.panneau(page)).toBeHidden();
    await expect(page.locator('html')).not.toHaveClass(/modal-open/);   // le défilement de la page est rendu
  });

  test('le clic à côté du panneau (sur le voile) le referme @ordinateur', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page);
    await page.mouse.click(5, 5);   // le voile couvre tout l'écran : un clic dans le coin est « à côté » (au téléphone le panneau EST l'écran)
    await expect(P.panneau(page)).toBeHidden();
    await expect(page.locator('html')).not.toHaveClass(/modal-open/);
  });

  test('un clic DANS le panneau, sur un choix, ne le ferme pas', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page);
    await P.choix(page, 'Apparence', 'Clair').click();
    await expect(P.panneau(page)).toBeVisible();
    await P.choix(page, 'Apparence', 'Sombre').click();
    await expect(P.panneau(page)).toBeVisible();
  });

  test('on ne peut pas ouvrir deux fois le panneau : un second clic sur le bouton ne le double pas', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page);
    await page.keyboard.press('Escape');
    await P.ouvrirReglages(page);
    await expect(P.panneau(page)).toHaveCount(1);
  });

  test('l\'onglet ouvert est RETENU quand on rouvre le panneau, puis oublié au rechargement @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page, 'Images');
    await P.fermerReglages(page);
    await P.ouvrirReglages(page);
    await expect(P.onglet(page, 'Images')).toHaveAttribute('aria-selected', 'true');
    await expect(P.pageOuverte(page).getByText("Taille d'affichage", { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    await P.ouvrirReglages(page);
    await expect(P.onglet(page, 'Affichage')).toHaveAttribute('aria-selected', 'true');
  });

  test('changer d\'onglet remet la page en haut (on ne reste pas au milieu de la page d\'avant)', async ({ page, ouvrirAppli }) => {
    await page.setViewportSize({ width: 1100, height: 520 });
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page, 'Affichage');
    const corps = P.panneau(page).locator('.settings-body');
    await corps.evaluate((e) => { e.scrollTop = 400; });
    expect(await corps.evaluate((e) => e.scrollTop)).toBeGreaterThan(50);
    await P.onglet(page, 'Sessions').click();
    expect(await corps.evaluate((e) => e.scrollTop)).toBe(0);
  });

  test('les réglages affichés reflètent l\'état de l\'appli à l\'ouverture (un état enregistré avec des choix non standard) @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({
      etat: P.etatFiche(['Alpha']),
      reglages: { [P.CLES.theme]: 'light', [P.CLES.halo]: 'net', [P.CLES.verre]: '1', [P.CLES.fondVerre]: 'rose' },
    });
    await P.ouvrirReglages(page, 'Affichage');
    expect(await P.choisi(page, 'Apparence')).toBe('Clair');
    expect(await P.choisi(page, 'Style du halo')).toBe('Net');
    expect(await P.estAllume(P.interrupteur(page, 'Verre dépoli'))).toBe(true);
    await expect(P.pastille(page, 'Couleur du fond', 'Rose')).toHaveAttribute('aria-checked', 'true');
  });
});

test.describe('Paramètres : ordre des onglets (souris) @parametres @ordinateur', () => {
  test('glisser un onglet à une autre place change l\'ordre ; il est retenu pour cet appareil et gardé après rechargement @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page);
    expect(await P.memoire(page, P.CLES.ordreOnglets)).toBeNull();
    await glisser(page, P.onglet(page, 'Avancé'), P.onglet(page, 'Affichage'), 'haut');
    await expect.poll(async () => P.panneau(page).getByRole('tab').allInnerTexts()).toHaveLength(7);
    // L'ordre est enregistré tout de suite ; la barre se redessine à la réouverture.
    await expect.poll(async () => (await P.reglageJson(page, P.CLES.ordreOnglets))?.settings?.[0]).toBe('Avancé');
    const ordre: string[] = (await P.reglageJson(page, P.CLES.ordreOnglets)).settings;
    expect([...ordre].sort()).toEqual([...P.ONGLETS].sort());
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    await P.ouvrirReglages(page);
    expect(await P.panneau(page).getByRole('tab').allInnerTexts()).toEqual(ordre);
    await expect(P.onglet(page, 'Affichage')).toHaveAttribute('aria-selected', 'true');   // « Affichage » reste l'onglet d'ouverture, où qu'il soit rangé
  });

  test('un clic juste après un glisser n\'ouvre pas l\'onglet lâché', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page, 'Affichage');
    await glisser(page, P.onglet(page, 'Images'), P.onglet(page, 'Sessions'), 'haut');
    await expect(P.onglet(page, 'Affichage')).toHaveAttribute('aria-selected', 'true');
    await expect(P.onglet(page, 'Images')).toHaveAttribute('aria-selected', 'false');
  });

  test('un ordre enregistré qui oublie un onglet (ou en cite un inconnu) garde tous les onglets : les inconnus passent à la suite', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']), reglages: { [P.CLES.ordreOnglets]: JSON.stringify({ settings: ['Données', 'Fantôme', 'Affichage'] }) } });
    await P.ouvrirReglages(page);
    expect(await P.panneau(page).getByRole('tab').allInnerTexts()).toEqual(['Données', 'Affichage', 'Métronome', 'Sessions', 'Vidéos', 'Images', 'Avancé']);
  });
});

test.describe('Paramètres : la fenêtre (place et taille) @parametres @ordinateur', () => {
  test('on déplace la fenêtre en tirant son titre ; elle se rouvre au même endroit, même après rechargement @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page);
    const avant = (await P.panneau(page).boundingBox())!;
    const titre = P.panneau(page).locator('.backups-title').first();
    const t = (await titre.boundingBox())!;
    await page.mouse.move(t.x + 20, t.y + t.height / 2);
    await page.mouse.down();
    await page.mouse.move(t.x + 20 - 120, t.y + t.height / 2 + 60, { steps: 8 });
    await page.mouse.up();
    await expect.poll(async () => Math.round((await P.panneau(page).boundingBox())!.x)).toBe(Math.round(avant.x - 120));
    const apres = (await P.panneau(page).boundingBox())!;
    expect(Math.round(apres.y)).toBe(Math.round(avant.y + 60));
    expect(Math.round(apres.width)).toBe(Math.round(avant.width));
    const memorisee = (await P.reglageJson(page, P.CLES.positions))['settings-panel'];
    expect(memorisee).toBeTruthy();
    await P.fermerReglages(page);
    await P.ouvrirReglages(page);
    const rouvert = (await P.panneau(page).boundingBox())!;
    expect(Math.round(rouvert.x)).toBe(Math.round(apres.x));
    expect(Math.round(rouvert.y)).toBe(Math.round(apres.y));
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    await P.ouvrirReglages(page);
    const rechargee = (await P.panneau(page).boundingBox())!;
    expect(Math.round(rechargee.x)).toBe(Math.round(apres.x));
    expect(Math.round(rechargee.y)).toBe(Math.round(apres.y));
  });

  test('la fenêtre ne peut pas être poussée tout à fait hors de l\'écran : sa barre du haut reste atteignable', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page);
    const t = (await P.panneau(page).locator('.backups-title').first().boundingBox())!;
    await page.mouse.move(t.x + 20, t.y + 10);
    await page.mouse.down();
    await page.mouse.move(t.x + 20 + 3000, t.y + 10 + 3000, { steps: 6 });
    await page.mouse.up();
    const b = (await P.panneau(page).boundingBox())!;
    const ecran = page.viewportSize()!;
    expect(b.x).toBeLessThanOrEqual(ecran.width - 120 + 1);
    expect(b.y).toBeLessThanOrEqual(ecran.height - 48 + 1);
    expect(b.y).toBeGreaterThanOrEqual(0);
  });

  test('une taille de fenêtre enregistrée est reprise à l\'ouverture', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']), reglages: { [P.CLES.tailles]: JSON.stringify({ 'settings-panel': { width: 640, height: 480 } }) } });
    await P.ouvrirReglages(page);
    const b = (await P.panneau(page).boundingBox())!;
    expect(Math.round(b.width)).toBe(640);
    expect(Math.round(b.height)).toBe(480);
    await expect(P.onglet(page, 'Données')).toBeVisible();
  });
});

test.describe('Paramètres : petits écrans d\'ordinateur @parametres @ordinateur', () => {
  for (const [l, h] of [[720, 500], [701, 700], [800, 420]] as const) {
    test(`fenêtre de navigateur de ${l} × ${h} px : le panneau tient dans l'écran, « Fermer » et les sept onglets restent atteignables @critique`, async ({ page, ouvrirAppli }) => {
      await page.setViewportSize({ width: l, height: h });
      await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
      await P.ouvrirReglages(page, 'Affichage');
      const b = (await P.panneau(page).boundingBox())!;
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(l + 1);
      expect(b.y + b.height).toBeLessThanOrEqual(h + 1);
      for (const n of P.ONGLETS) {
        const o = (await P.onglet(page, n).boundingBox())!;
        expect(o.y, n).toBeGreaterThanOrEqual(b.y - 1);
        expect(o.y + o.height, n).toBeLessThanOrEqual(b.y + b.height + 1);
        expect(o.height, `hauteur de l'onglet ${n}`).toBeGreaterThanOrEqual(28);
      }
      const f = (await P.boutonFermer(page).boundingBox())!;
      expect(f.y + f.height).toBeLessThanOrEqual(h + 1);
      await P.fermerReglages(page);
    });
  }
});
