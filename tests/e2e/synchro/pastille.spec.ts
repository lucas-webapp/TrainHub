// MODULE « synchro » — LA PASTILLE NE DIT « SYNCHRONISÉ » QUE S'IL NE RESTE RIEN À ENVOYER (SY-05, v309, 27/12/2026). Avant : un envoi déjà parti la remettait sur « Synchronisé » en se terminant, alors
// qu'une modification plus récente attendait encore ; fermer l'onglet à cet instant ne prévenait pas, et un autre appareil voyait l'état d'avant (« Fichier indisponible ici »).
import type { BrowserContext, Page } from '@playwright/test';
import { test, expect, adresse, attendreSynchro, attendreTitresCloud, attendreTitresLocaux, connecter, deconnecter, document, documents, lancerConnexion, pastille, pilule, titresCloud } from './aide-synchro';
import { ajouterExercice } from '../bibliotheque/aide-bibliotheque';
import { ajouterFichier, etatFiche, exo, fiche, ouvrirTechnique, sansBlobIndexedDB } from '../fiche/aide-fiche';
import { grosFichier } from '../robustesse/aide-robustesse';

/** Retient l'envoi dont le corps correspond à `motif` (il est parti, le cloud ne l'a pas encore) jusqu'à `lacher()`. */
async function retenirEnvoi(context: BrowserContext, motif: RegExp) {
  let partir!: () => void, lacher!: () => void;
  const parti = new Promise<void>((r) => { partir = r; }), libre = new Promise<void>((r) => { lacher = r; });
  // les fichiers, captures et séances partent par le flux d'écriture ; le document principal, par une transaction (« :commit », v310)
  await context.route(/127\.0\.0\.1:8180\/(google\.firestore\.v1\.Firestore\/Write\/channel|v1\/.*:commit)/, async (route) => {
    if (motif.test(route.request().postData() || '')) { partir(); await libre; }
    await route.fallback();
  });
  return { parti, lacher };
}
/** Note chaque état que prend la pastille, et si fermer l'onglet à cet instant préviendrait. */
const noter = (page: Page) => page.evaluate(() => {
  const w = window as any, el = w.document.querySelector('#sync-status')!;
  const prend = () => { const ev = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(ev); const e = el.getAttribute('data-etat'), l = w.__notes; if (!l.length || l[l.length - 1].etat !== e) l.push({ etat: e, previent: ev.defaultPrevented }); };
  w.__notes = []; prend();
  new MutationObserver(prend).observe(el, { attributes: true, attributeFilter: ['data-etat'] });
});
const notes = (page: Page) => page.evaluate(() => (window as any).__notes as { etat: string; previent: boolean }[]);

test.describe('Synchro : la pastille dit vrai @synchro', () => {
  test.describe.configure({ timeout: 90_000 });

  test('modification faite pendant un envoi : « Synchronisé » n\'apparaît qu\'une fois les deux dans le cloud, et fermer avant prévient @critique', async ({ page, ouvrirAppli }, testInfo) => {
    await ouvrirAppli({ exercices: [{ titre: 'Alpha' }] });
    const uid = await connecter(page, adresse(testInfo.project.name, 'e2e-pastille-envoi'));
    await attendreTitresCloud(uid, ['Alpha']);
    const envoi = await retenirEnvoi(page.context(), /Premier/);
    await ajouterExercice(page, 'Premier');
    await envoi.parti;
    await noter(page);
    await ajouterExercice(page, 'Second');
    await expect.poll(async () => (await notes(page)).map((n) => n.etat)).toContain('pending');
    envoi.lacher();
    await attendreTitresCloud(uid, ['Alpha', 'Premier', 'Second']);
    await attendreSynchro(page);
    const vus = await notes(page);
    expect(vus.filter((n) => n.etat === 'synced'), `états traversés : ${vus.map((n) => n.etat).join(' → ')}`).toEqual([{ etat: 'synced', previent: false }]);
    expect(vus.at(-1)!.etat).toBe('synced');
    expect(vus.slice(0, -1).every((n) => n.previent), 'fermer l\'onglet avant la fin prévient toujours').toBe(true);
  });

  test('gros fichier encore en route alors que la fiche est déjà dans le cloud : pas « Synchronisé », et fermer prévient @critique', async ({ page, ouvrirAppli, browserName }, testInfo) => {
    sansBlobIndexedDB(test, browserName);
    await ouvrirAppli({ etat: etatFiche(['Gamme']) });
    const uid = await connecter(page, adresse(testInfo.project.name, 'e2e-pastille-fichier'));
    await ouvrirTechnique(page);
    // 4 morceaux : les trois premiers partent ensemble, le quatrième ensuite ; la fiche passe entre les deux.
    const debut = await retenirEnvoi(page.context(), /trainhub-file-\w+-0/), fin = await retenirEnvoi(page.context(), /trainhub-file-\w+-3/);
    await ajouterFichier(page, fiche(page, 'Gamme'), grosFichier('recueil.pdf', 2_700_000));
    await debut.parti;
    await noter(page);
    await expect(pastille(page)).toHaveAttribute('data-etat', 'syncing', { timeout: 10_000 });   // l'envoi de la fiche est demandé
    debut.lacher();
    await fin.parti;
    await expect.poll(async () => JSON.stringify(await document(uid, 'trainhub')), { message: 'la fiche est dans le cloud', timeout: 20_000 }).toContain('recueil.pdf');
    await page.evaluate(() => new Promise((r) => setTimeout(r, 1000)));
    expect((await notes(page)).filter((n) => n.etat === 'synced' || !n.previent), 'un morceau manque encore').toEqual([]);
    fin.lacher();
    await expect.poll(async () => (await exo(page, 'Gamme')).files[0].cloud, { timeout: 40_000 }).toBe(true);
    await expect.poll(async () => /"cloud":true/.test(JSON.stringify(await document(uid, 'trainhub'))), { timeout: 20_000 }).toBe(true);
    await attendreSynchro(page);
    expect((await documents(uid)).filter((d) => d.startsWith('trainhub-file-'))).toHaveLength(4);
    expect((await notes(page)).filter((n) => n.etat === 'synced')).toHaveLength(1);
  });

  test('appli rouverte sans réseau avec une modification pas encore partie : au retour du réseau elle part toute seule, et « Synchronisé » attend qu\'elle y soit @critique', async ({ page, ouvrirAppli }, testInfo) => {
    await ouvrirAppli({ exercices: [{ titre: 'Alpha' }] });
    const uid = await connecter(page, adresse(testInfo.project.name, 'e2e-pastille-rouverte'));
    await attendreTitresCloud(uid, ['Alpha']);
    const emulateurs = /127\.0\.0\.1:(8180|9199)\//;
    await page.context().route(emulateurs, (r) => r.abort('internetdisconnected'));
    await ajouterExercice(page, 'Dans le métro');
    await attendreTitresLocaux(page, ['Alpha', 'Dans le métro']);
    page.on('dialog', (d) => d.accept());                       // « Quitter le site ? » : oui
    await page.reload();
    await expect(pilule(page)).toBeVisible({ timeout: 15_000 });
    await expect(pastille(page)).toHaveAttribute('data-etat', 'error', { timeout: 20_000 });
    await noter(page);
    expect(await titresCloud(uid)).toEqual(['Alpha']);
    const saisie = page.locator('#folder-container .add-exercise-row input');
    await saisie.fill('En cours de frappe');                    // la synchro refaite ne doit pas effacer ce qu'on tape
    await page.context().unroute(emulateurs);                   // on ne touche à rien d'autre
    await attendreTitresCloud(uid, ['Alpha', 'Dans le métro']);
    await attendreSynchro(page);
    await expect(saisie).toHaveValue('En cours de frappe');
    await expect(saisie).toBeFocused();
    expect((await notes(page)).filter((n) => n.etat === 'synced')).toHaveLength(1);
  });

  test('première connexion sans réseau vers le cloud, qui est vide : tout part au retour du réseau, sans rien toucher', async ({ page, ouvrirAppli }, testInfo) => {
    await ouvrirAppli({ exercices: [{ titre: 'Alpha' }] });
    const firestore = /127\.0\.0\.1:8180\//;
    await page.context().route(firestore, (r) => r.abort('internetdisconnected'));
    const uid = await lancerConnexion(page, adresse(testInfo.project.name, 'e2e-pastille-vide'));
    await expect(pastille(page)).toHaveAttribute('data-etat', 'error', { timeout: 20_000 });
    await page.context().unroute(firestore);
    await attendreTitresCloud(uid, ['Alpha']);
    await attendreSynchro(page);
  });

  test('déconnexion alors qu\'un envoi n\'a pas abouti, puis un autre compte : la pastille ne reste pas bloquée sur « en cours »', async ({ page, ouvrirAppli }, testInfo) => {
    await ouvrirAppli({ exercices: [{ titre: 'Alpha' }] });
    await connecter(page, adresse(testInfo.project.name, 'e2e-pastille-un'));
    await page.context().setOffline(true);
    await ajouterExercice(page, 'Hors réseau');
    await expect(pastille(page)).toHaveAttribute('data-etat', 'syncing', { timeout: 10_000 });
    await deconnecter(page);
    await page.context().setOffline(false);
    const autre = await connecter(page, adresse(testInfo.project.name, 'e2e-pastille-deux'));
    await attendreTitresCloud(autre, ['Alpha', 'Hors réseau']);
    await ajouterExercice(page, 'Ensuite');
    await attendreTitresLocaux(page, ['Alpha', 'Hors réseau', 'Ensuite']);
    await attendreTitresCloud(autre, ['Alpha', 'Hors réseau', 'Ensuite']);
    await attendreSynchro(page);
  });
});
