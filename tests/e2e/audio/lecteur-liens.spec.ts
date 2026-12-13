// MODULE « audio » — LECTEUR : liens vers des sons (adresses de partage). Observé en boîte noire (13/12/2026) : un lien de la fiche dont l'adresse finit par un format audio, ou dont le nom évoque un son (« mp3 », « audio »…) hors des sites
// de streaming, s'ouvre dans le lecteur ; une adresse Google Drive / Dropbox est convertie en adresse de fichier lisible (Drive : `uc?export=download&id=…`, Dropbox : `raw=1` sans `dl`) ; si le site refuse la lecture directe, le lecteur
// le dit, propose d'ouvrir dans un onglet et, pour Drive, montre le lecteur de Drive intégré ; un chemin de fichier de l'ordinateur (file:///…) ne peut pas s'ouvrir : l'appli l'explique ; un site de streaming (Spotify…) s'ouvre dans un onglet.
// Aucune requête réelle : Drive, Dropbox et Spotify sont interrompus ou remplacés par la route de test.
import { test, expect } from '../support/fixtures';
import * as A from './aide-audio';

const ouvrirFiche = async (page: import('@playwright/test').Page, ouvrirAppli: (o?: any) => Promise<import('@playwright/test').Page>, liens: Array<{ id: string; label: string; url: string }>) => {
  await page.context().route(/^https:\/\/(www\.dropbox\.com|dl\.dropboxusercontent\.com|open\.spotify\.com)\//, (route) => route.request().url().includes('spotify') ? route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>site de test</title>' }) : route.abort('blockedbyclient'));
  await A.espionnerSon(page);
  await ouvrirAppli({ accueil: 'jamais', etat: A.etatFiche([{ titre: 'Gamme', extra: { links: liens } }]) });
  await A.ouvrirTechnique(page);
  const f = A.fiche(page, 'Gamme');
  await A.ouvrirOnglet(f, 'Liens et fichiers');
  return f;
};

test.describe('Audio : liens vers des sons @audio', () => {
  test('un lien Google Drive est converti en adresse de téléchargement direct @critique', async ({ page, ouvrirAppli }) => {
    const f = await ouvrirFiche(page, ouvrirAppli, [{ id: 'l1', label: 'Backing mp3', url: 'https://drive.google.com/file/d/1AbCdEf_GhI-jKl/view?usp=sharing' }]);
    await f.getByRole('link', { name: /^Backing mp3/ }).click();
    await expect(A.titreLecteur(page)).toHaveText('Backing mp3');
    await expect.poll(async () => (await A.evenements(page, 'src')).map((e) => e.v)).toContain('https://drive.google.com/uc?export=download&id=1AbCdEf_GhI-jKl');
  });

  test('si Drive refuse la lecture directe, le lecteur l\'explique, propose l\'onglet, essaie l\'adresse de contenu actuelle et montre le lecteur de Drive', async ({ page, ouvrirAppli, browserName }) => {
    // ENV-AU-03 : le WebKit de Playwright pour Linux n'émet pas d'événement `error` sur un élément média dont la requête est interrompue par une route de test : le message ne peut pas apparaître ici ; à vérifier sur Safari.
    test.fixme(browserName === 'webkit', 'ENV-AU-03 : WebKit-Linux : pas d\'événement error sur une requête média interrompue ; à vérifier sur Safari / iPhone.');
    const f = await ouvrirFiche(page, ouvrirAppli, [{ id: 'l1', label: 'Backing mp3', url: 'https://drive.google.com/file/d/1AbCdEf_GhI-jKl/view?usp=sharing' }]);
    await f.getByRole('link', { name: /^Backing mp3/ }).click();
    await expect(A.erreur(page)).toContainText('Lien illisible dans l\'appli');
    await expect(A.erreur(page).getByRole('button', { name: 'Ouvrir dans un onglet' })).toBeVisible();
    await expect(A.erreur(page).locator('iframe[title="Lecteur Google Drive"]')).toHaveAttribute('src', 'https://drive.google.com/file/d/1AbCdEf_GhI-jKl/preview');
    // Le 1er refus déclenche un second essai, sur l'adresse de contenu actuelle de Drive.
    await expect.poll(async () => (await A.evenements(page, 'src')).map((e) => e.v)).toContain('https://drive.usercontent.google.com/download?id=1AbCdEf_GhI-jKl&export=download&confirm=t');
  });

  test('un lien Dropbox est lu en direct : « dl=0 » devient « raw=1 »', async ({ page, ouvrirAppli }) => {
    const f = await ouvrirFiche(page, ouvrirAppli, [{ id: 'l1', label: 'Boucle mp3', url: 'https://www.dropbox.com/s/abc123/boucle.mp3?dl=0' }]);
    await f.getByRole('link', { name: /^Boucle mp3/ }).click();
    await expect.poll(async () => (await A.evenements(page, 'src')).map((e) => e.v)).toContain('https://www.dropbox.com/s/abc123/boucle.mp3?raw=1');
  });

  test('un chemin de fichier de l\'ordinateur (file:///…) n\'est pas lisible : une boîte l\'explique et propose de choisir le fichier, le lecteur ne s\'ouvre pas', async ({ page, ouvrirAppli }) => {
    const f = await ouvrirFiche(page, ouvrirAppli, [{ id: 'l1', label: 'Mon morceau', url: 'file:///Users/lucas/Musique/morceau.m4a' }]);
    await f.getByRole('link', { name: /^Mon morceau/ }).click();
    const boite = page.getByRole('dialog', { name: 'Fichier de votre ordinateur' });
    await expect(boite).toBeVisible();
    await expect(boite).toContainText('Ce lien désigne un fichier de cet ordinateur');
    await expect(boite).toContainText('morceau.m4a');
    await expect(boite.getByRole('button', { name: 'Choisir le fichier…' })).toBeVisible();
    await boite.getByRole('button', { name: 'Annuler' }).click();
    await expect(boite).toBeHidden();
    await expect(A.boite(page)).toHaveCount(0);
  });

  test('un lien vers un site de streaming (Spotify) s\'ouvre dans un onglet, pas dans le lecteur', async ({ page, ouvrirAppli }) => {
    // Aucune requête réelle vers Spotify : on observe l'ouverture demandée au navigateur (fenêtre / lien « _blank ») sans la laisser partir.
    await page.addInitScript(() => {
      (window as any).__ouverts = [];
      window.open = ((u: string) => { (window as any).__ouverts.push(String(u)); return null; }) as any;
      document.addEventListener('click', (e) => { const a = (e.target as HTMLElement).closest?.('a[target=_blank]') as HTMLAnchorElement | null; if (a && /spotify/.test(a.href)) { e.preventDefault(); (window as any).__ouverts.push(a.href); } }, true);
    });
    const f = await ouvrirFiche(page, ouvrirAppli, [{ id: 'l1', label: 'Playlist audio', url: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M' }]);
    await f.getByRole('link', { name: /^Playlist audio/ }).click();
    await expect.poll(() => page.evaluate(() => (window as any).__ouverts)).toEqual(['https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M']);
    await expect(A.boite(page)).toHaveCount(0);
  });

  test('un lien qui n\'est pas un son (page web) s\'ouvre dans un onglet, pas dans le lecteur', async ({ page, ouvrirAppli, context, baseURL }) => {
    const f = await ouvrirFiche(page, ouvrirAppli, [{ id: 'l1', label: 'Le site', url: new URL('/index.html', baseURL!).href }]);
    const [onglet] = await Promise.all([context.waitForEvent('page'), f.getByRole('link', { name: /^Le site/ }).click()]);
    await expect.poll(() => onglet.url()).toContain('/index.html');
    await expect(A.boite(page)).toHaveCount(0);
  });
});
