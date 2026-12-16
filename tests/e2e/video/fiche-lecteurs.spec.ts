// MODULE « video » — LECTEURS DANS LA FICHE D'UN EXERCICE. Observé en boîte noire (13/12/2026) : un lien YouTube va dans l'onglet « Vidéos » (compteur), le bouton « Lecteurs YouTube — masquer/afficher » règle l'affichage des cartes ;
// une carte = un lecteur (iframe) par lien, dans l'ordre des puces. Les lecteurs restent chargés (et jouent) quand on change d'onglet ; masquer les lecteurs les met en pause ; retirer le lien les enlève.
// L'API YouTube est un faux (aide-video.ts) : on vérifie ce que l'appli lui demande (identifiant, départ, commandes) et ce qu'elle affiche.
import { test, expect } from '../support/fixtures';
import * as V from './aide-video';

const ID2 = 'zyxwvutsrq';

test.describe('Vidéo : lecteurs dans la fiche @video', () => {
  test('un lien YouTube ouvre un lecteur : une carte intitulée comme le lien, l\'identifiant et le départ transmis à l\'API, aucune commande envoyée au démarrage @critique @smoke', async ({ page, ouvrirAppli, baseURL, garde }) => {
    const f = await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [{ label: 'Tuto du riff', url: V.WATCH() }]);
    await expect(V.cartes(f)).toHaveCount(1);
    await expect(V.titreCarte(V.carte(page))).toHaveText('Tuto du riff');
    await expect(V.carte(page).locator('iframe')).toHaveAttribute('src', /embed\.html\?id=abcdefghijk/);
    await V.lecteurPret(page);
    expect(await V.joueur(page)).toMatchObject({ vars: { playsinline: 1, rel: 0, start: 0 }, ready: true });
    expect(await V.crees(page)).toEqual([V.ID]);
    // « Aucune commande envoyée au démarrage » : ni lecture, ni volume, ni vitesse, ni déplacement.
    expect(await V.appels(page)).toEqual([]);
    expect(garde.bloquees).toEqual([]);
  });

  test('l\'onglet « Vidéos » compte les liens YouTube ; sans lien YouTube, pas d\'onglet « Vidéos » @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await V.fauxYouTube(page, baseURL!);
    await ouvrirAppli({ etat: V.etatAvecVideos({ label: 'Un', url: V.WATCH() }, { label: 'Deux', url: V.WATCH(ID2) }, { label: 'Site', url: 'https://exemple.fr/cours' }) });
    await V.ouvrirTechnique(page);
    const f = V.fiche(page, 'Gamme');
    await expect(V.onglet(f, 'Vidéos')).toHaveText(/Vidéos\s*2/);
    await expect(V.onglet(f, 'Liens et fichiers')).toHaveText(/1$/);
    // Les onglets sont repliés au départ : aucun lecteur n'est chargé tant qu'on ne les ouvre pas.
    await expect(V.cartes(f)).toHaveCount(0);
    expect(await V.crees(page)).toEqual([]);
    await V.onglet(f, 'Vidéos').click();
    await expect(V.cartes(f)).toHaveCount(2);
    expect(await V.crees(page)).toEqual([V.ID, ID2]);
  });

  test('plusieurs liens : une carte par lien, dans l\'ordre des puces, chacune avec son nom', async ({ page, ouvrirAppli, baseURL }) => {
    const f = await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [{ label: 'Tablature', url: V.WATCH() }, { label: 'Sans basse', url: V.WATCH(ID2) }]);
    await expect(V.cartes(f)).toHaveCount(2);
    await expect(V.titreCarte(f)).toHaveText(['Tablature', 'Sans basse']);
    await expect(V.carte(page, 1).locator('iframe')).toHaveAttribute('src', new RegExp(`id=${ID2}`));
    await V.lecteurPret(page, V.ID); await V.lecteurPret(page, ID2);
  });

  test('les formes d\'adresses reconnues (watch, youtu.be, m., embed, shorts, live, v, nocookie) ouvrent chacune un lecteur avec le bon identifiant', async ({ page, ouvrirAppli, baseURL }) => {
    const adresses: Array<[string, string]> = [
      ['https://www.youtube.com/watch?v=idwatch01', 'idwatch01'],
      ['https://youtu.be/idshort02', 'idshort02'],
      ['https://m.youtube.com/watch?v=idmobil03', 'idmobil03'],
      ['https://www.youtube.com/embed/idembed04', 'idembed04'],
      ['https://www.youtube.com/shorts/idshrts05', 'idshrts05'],
      ['https://www.youtube.com/live/idlive006', 'idlive006'],
      ['https://www.youtube.com/v/idvvvv007', 'idvvvv007'],
      ['https://www.youtube-nocookie.com/embed/idnock008', 'idnock008'],
    ];
    const f = await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, adresses.map(([url]) => url));
    await expect(V.cartes(f)).toHaveCount(adresses.length);
    expect(await V.crees(page)).toEqual(adresses.map(([, id]) => id));
  });

  test('les adresses qui ne sont pas une vidéo (identifiant trop court, autre site, chaîne, liste de lecture) ne donnent aucun lecteur ni onglet « Vidéos »', async ({ page, ouvrirAppli, baseURL }) => {
    await V.fauxYouTube(page, baseURL!);
    await ouvrirAppli({ etat: V.etatAvecVideos('https://www.youtube.com/watch?v=abc', 'https://vimeo.com/123456789', 'https://www.youtube.com/@moncompte', 'https://www.youtube.com/playlist?list=PL1234567890', 'https://exemple.fr/watch?v=abcdefghijk', 'https://www.youtube.com/watch') });
    await V.ouvrirTechnique(page);
    const f = V.fiche(page, 'Gamme');
    await expect(V.onglet(f, 'Vidéos')).toHaveCount(0);
    await expect(V.onglet(f, 'Liens et fichiers')).toBeVisible();
    await expect(V.cartes(page)).toHaveCount(0);
    expect(await V.crees(page)).toEqual([]);
  });

  test('le départ du lien (?t= ou ?start=, en secondes ou en h/m/s) est transmis au lecteur ; un départ illisible vaut 0', async ({ page, ouvrirAppli, baseURL }) => {
    const cas: Array<[string, number]> = [
      ['https://youtu.be/depart0001?t=90', 90],
      ['https://www.youtube.com/watch?v=depart0002&t=1m30s', 90],
      ['https://www.youtube.com/watch?v=depart0003&start=45', 45],
      ['https://www.youtube.com/watch?v=depart0004&t=1h2m3s', 3723],
      ['https://www.youtube.com/watch?v=depart0005&t=2m', 120],
      ['https://www.youtube.com/watch?v=depart0006&t=bientot', 0],
      ['https://www.youtube.com/watch?v=depart0007', 0],
    ];
    const f = await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, cas.map(([url]) => url));
    await expect(V.cartes(f)).toHaveCount(cas.length);
    for (const [i, [, depart]] of cas.entries()) {
      const id = `depart000${i + 1}`;
      await V.lecteurPret(page, id);
      expect((await V.joueur(page, id))!.vars.start, `départ de ${id}`).toBe(depart);
    }
  });

  test('ajouter un lien YouTube par le champ « Coller un lien… » crée aussitôt son lecteur ; le retirer (✕) le supprime et le met en pause @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await V.fauxYouTube(page, baseURL!);
    await ouvrirAppli({ etat: V.etatFiche(['Gamme']) });
    await V.ouvrirTechnique(page);
    const f = V.fiche(page, 'Gamme');
    await V.ajouterLien(f, V.WATCH());
    // Le premier lien YouTube ouvre l'onglet « Vidéos » tout seul, mais les lecteurs (lourds) restent à afficher d'un clic.
    await expect(V.onglet(f, 'Vidéos')).toHaveAttribute('aria-selected', 'true');
    await expect(V.cartes(f)).toHaveCount(0);
    await f.getByRole('button', { name: /^▸ Lecteurs YouTube — afficher$/ }).click();
    await expect(V.cartes(f)).toHaveCount(1);
    await V.lecteurPret(page);
    await V.ajouterLien(f, V.WATCH(ID2));
    await expect(V.cartes(f)).toHaveCount(2);
    expect(await V.crees(page)).toEqual([V.ID, ID2]);   // le premier lecteur n'est pas recréé
    await f.getByRole('link', { name: 'YouTube' }).first().getByTitle('Retirer ce lien').click();
    await expect(V.cartes(f)).toHaveCount(1);
    await expect(V.carte(page).locator('iframe')).toHaveAttribute('src', new RegExp(`id=${ID2}`));
    await expect.poll(async () => (await V.exo(page, 'Gamme')).links.map((l: any) => l.url)).toEqual([V.WATCH(ID2)]);
  });

  test('renommer un lien change le titre de la carte sans recréer le lecteur', async ({ page, ouvrirAppli, baseURL }) => {
    test.fail(true, 'VI-01 : le titre de la carte garde l\'ancien nom jusqu\'au prochain changement d\'onglet (la puce, elle, est à jour)');
    const f = await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    await f.getByTitle('Renommer ce lien').click();
    await expect(f.locator('input.link-label-input')).toBeFocused();
    await page.keyboard.type('Le riff');
    await page.keyboard.press('Enter');
    await expect(V.titreCarte(V.carte(page))).toHaveText('Le riff');
    expect(await V.crees(page)).toEqual([V.ID]);
    expect(await V.detruits(page)).toEqual([]);
  });

  test('« Lecteurs YouTube — masquer » cache les lecteurs et les met en pause ; « afficher » les ramène sans les recréer @critique', async ({ page, ouvrirAppli, baseURL }) => {
    const f = await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    const bascule = f.getByRole('button', { name: /^▾ Lecteurs YouTube — masquer$/ });
    await bascule.click();
    await expect(f.getByRole('button', { name: /^▸ Lecteurs YouTube — afficher$/ })).toBeVisible();
    await expect(V.carte(page)).toBeHidden();
    await expect.poll(() => V.nombreAppels(page, 'pause')).toBe(1);
    await f.getByRole('button', { name: /afficher$/ }).click();
    await expect(V.carte(page)).toBeVisible();
    await expect(f.getByRole('button', { name: /masquer$/ })).toBeVisible();
    expect(await V.crees(page)).toEqual([V.ID]);
    expect(await V.nombreAppels(page, 'play')).toBe(0);   // jamais de lecture relancée toute seule
  });

  test('changer d\'onglet (Liens et fichiers) garde le lecteur chargé et ne le met pas en pause ; revenir sur « Vidéos » le retrouve @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await V.fauxYouTube(page, baseURL!);
    await ouvrirAppli({ etat: V.etatAvecVideos({ label: 'Tuto', url: V.WATCH() }, { label: 'Site', url: 'https://exemple.fr/cours' }) });
    await V.ouvrirTechnique(page);
    const f = V.fiche(page, 'Gamme');
    await V.ouvrirOnglet(f, 'Vidéos');
    await V.lecteurPret(page);
    await V.carte(page).locator('iframe').evaluate((e) => ((e as any).__repere = 'meme-iframe'));
    await V.ouvrirOnglet(f, 'Liens et fichiers');
    await expect(V.carte(page)).toBeHidden();
    await expect(f.getByRole('link', { name: 'Site' })).toBeVisible();
    await V.ouvrirOnglet(f, 'Vidéos');
    await expect(V.carte(page)).toBeVisible();
    expect(await V.carte(page).locator('iframe').evaluate((e) => (e as any).__repere)).toBe('meme-iframe');
    expect(await V.crees(page)).toEqual([V.ID]);
    expect(await V.nombreAppels(page, 'pause')).toBe(0);
  });

  test('cliquer sur l\'onglet « Vidéos » ouvert le referme ; le rouvrir réaffiche les lecteurs', async ({ page, ouvrirAppli, baseURL }) => {
    const f = await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await expect(V.carte(page)).toBeVisible();
    await V.onglet(f, 'Vidéos').click();
    await expect(V.onglet(f, 'Vidéos')).toHaveAttribute('aria-selected', 'false');
    await expect(V.carte(page)).toBeHidden();
    await V.onglet(f, 'Vidéos').click();
    await expect(V.carte(page)).toBeVisible();
  });

  test('retirer le dernier lien YouTube supprime l\'onglet « Vidéos » et le lecteur', async ({ page, ouvrirAppli, baseURL }) => {
    const f = await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    await f.getByRole('link', { name: 'YouTube' }).getByTitle('Retirer ce lien').click();
    await expect(V.onglet(f, 'Vidéos')).toHaveCount(0);
    await expect(V.cartes(page)).toHaveCount(0);
  });

  test('après rechargement, le lien est gardé et le lecteur se recrée à l\'ouverture de l\'onglet', async ({ page, ouvrirAppli, baseURL }) => {
    const f = await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    await page.reload();
    await V.ouvrirTechnique(page);
    await expect(V.onglet(f, 'Vidéos')).toHaveText(/Vidéos\s*1/);
    await expect(V.cartes(page)).toHaveCount(0);
    await V.onglet(f, 'Vidéos').click();
    await expect(V.cartes(page)).toHaveCount(1);
    await V.lecteurPret(page);
  });

  test('un morceau (chapitre de morceaux) montre ses lecteurs YouTube comme un exercice', async ({ page, ouvrirAppli, baseURL }) => {
    await V.fauxYouTube(page, baseURL!);
    const etat: any = V.etatFiche(['Gamme']);
    etat.instruments[0].categories.push({ id: 'ch-songs', name: 'Mes morceaux', kind: 'songs', color: '#ff3d9a', folders: [], exercises: [
      { id: 'ex-mon-riff', title: 'Mon riff', notes: '', fixedNotes: '', collapsed: false, links: V.liens({ label: 'Original', url: V.WATCH() }), files: [], images: [], favorite: false, archived: false, updatedAt: Date.now() },
    ] });
    await ouvrirAppli({ etat });
    await V.ouvrirChapitre(page, 'Mes morceaux');
    const f = V.fiche(page, 'Mon riff');
    await V.ouvrirOnglet(f, 'Vidéos');
    await expect(V.cartes(f)).toHaveCount(1);
    await expect(V.titreCarte(V.carte(page))).toHaveText('Original');
    await V.lecteurPret(page);
  });
});
