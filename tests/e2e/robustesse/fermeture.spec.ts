// MODULE « robustesse » — GARDE-FOU DE FERMETURE PENDANT UNE SYNCHRO. Observé en boîte noire (17/12/2026, 3 moteurs) : la pastille `#sync-status` porte `data-etat` ; tant qu'elle vaut `pending` (envoi différé de 1,5 s),
// `syncing` (envoi en cours) ou `error`, fermer ou recharger l'onglet déclenche la boîte du navigateur « Quitter le site ? » (événement `beforeunload`) ; `synced` ou aucun compte : pas de boîte. Refuser la boîte laisse
// l'onglet ouvert, l'accepter le ferme ; dans les deux cas la dernière modification est déjà dans la mémoire locale et part au cloud à la prochaine ouverture. (Le garde-fou d'une session en cours d'édition : module `session`.)
import { test, expect, adresse, attendreTitresCloud, attendreTitresLocaux, pastille, titresCloud } from '../synchro/aide-synchro';
import { ajouterExercice, titresVue } from '../bibliotheque/aide-bibliotheque';
import { surveillerErreurs, attendreSynchro, connecter } from './aide-robustesse';

test.describe.configure({ timeout: 90_000 });
/** L'événement `beforeunload` envoyé à la page : l'appli le « retient-elle » (preventDefault) ? */
const retient = (page: any) => page.evaluate(() => { const ev = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(ev); return ev.defaultPrevented; });
/** Ferme l'onglet comme le ferait l'utilisateur (le navigateur déclenche beforeunload) ; rend les boîtes vues. `reponse` : ce qu'on répond à « Quitter le site ? ».
 *  `page.close({ runBeforeUnload })` n'attend pas la fin : on attend donc soit la boîte (puis la fermeture si on l'accepte), soit la fermeture. */
async function fermerAvecGarde(page: any, reponse: 'quitter' | 'rester') {
  const boites: string[] = [];
  let boite!: () => void;
  const boiteVue = new Promise<void>((r) => { boite = r; });
  const ecoute = async (d: any) => { boites.push(d.type()); await (reponse === 'quitter' ? d.accept() : d.dismiss()); boite(); };
  page.on('dialog', ecoute);
  const ferme = page.waitForEvent('close').catch(() => {});
  await page.close({ runBeforeUnload: true });
  await (reponse === 'quitter' ? ferme : Promise.race([ferme, boiteVue]));
  page.off('dialog', ecoute);
  return boites;
}
const emulateurs = /127\.0\.0\.1:(8180|9199)\//;

test.describe('Robustesse : garde-fou de fermeture @robustesse', () => {
  test('sans compte et connecté « Synchronisé » : aucun avertissement ; l\'onglet se ferme sans boîte @critique', async ({ page, ouvrirAppli }, testInfo) => {
    await ouvrirAppli({ accueil: 'jamais', exercices: [{ titre: 'Alpha' }] });
    await ajouterExercice(page, 'Sans compte');
    expect(await retient(page)).toBe(false);
    await attendreTitresLocaux(page, ['Alpha', 'Sans compte']);
    await connecter(page, adresse(testInfo.project.name, 'e2e-garde-ok'));
    expect(await retient(page)).toBe(false);
    expect(await fermerAvecGarde(page, 'rester')).toEqual([]);
    await expect.poll(() => page.isClosed()).toBe(true);
  });

  test('modification pas encore envoyée (réseau coupé : « en attente » puis « synchronisation en cours ») : la boîte « Quitter le site ? » s\'ouvre ; refusée, l\'onglet reste, acceptée il se ferme @critique', async ({ page, ouvrirAppli }, testInfo) => {
    const erreurs = surveillerErreurs(page);
    await ouvrirAppli({ exercices: [{ titre: 'Alpha' }] });
    const uid = await connecter(page, adresse(testInfo.project.name, 'e2e-garde-coupe'));
    await attendreTitresCloud(uid, ['Alpha']);
    await page.context().setOffline(true);
    await ajouterExercice(page, 'Hors réseau');
    await expect(pastille(page)).toHaveAttribute('data-etat', /^(pending|syncing)$/);
    expect(await retient(page)).toBe(true);
    await expect(pastille(page)).toHaveAttribute('data-etat', 'syncing', { timeout: 10_000 });   // l'envoi est tenté, sans pouvoir aboutir
    expect(await retient(page)).toBe(true);

    expect(await fermerAvecGarde(page, 'rester')).toEqual(['beforeunload']);
    expect(page.isClosed()).toBe(false);
    expect(await titresVue(page)).toEqual(['Alpha', 'Hors réseau']);   // rien n'a bougé
    expect(await titresCloud(uid)).toEqual(['Alpha']);

    expect(await fermerAvecGarde(page, 'quitter')).toEqual(['beforeunload']);
    await expect.poll(() => page.isClosed()).toBe(true);
    expect(erreurs.liste).toEqual([]);
  });

  test('onglet fermé malgré l\'avertissement : la modification est gardée dans l\'appareil et part au cloud à la prochaine ouverture @critique', async ({ page, ouvrirAppli, context }, testInfo) => {
    await ouvrirAppli({ exercices: [{ titre: 'Alpha' }] });
    const uid = await connecter(page, adresse(testInfo.project.name, 'e2e-garde-reouverture'));
    await attendreTitresCloud(uid, ['Alpha']);
    await context.setOffline(true);
    await ajouterExercice(page, 'Fait avant la fermeture');
    await expect(pastille(page)).toHaveAttribute('data-etat', 'syncing', { timeout: 10_000 });
    expect(await fermerAvecGarde(page, 'quitter')).toEqual(['beforeunload']);
    expect(await titresCloud(uid)).toEqual(['Alpha']);

    await context.setOffline(false);
    const rouvert = await context.newPage();
    await rouvert.goto('/index.html');
    await expect(rouvert.locator('#folder-container')).toBeAttached();
    await expect.poll(() => titresVue(rouvert)).toEqual(['Alpha', 'Fait avant la fermeture']);
    await attendreSynchro(rouvert);
    await attendreTitresCloud(uid, ['Alpha', 'Fait avant la fermeture']);
    expect(await retient(rouvert)).toBe(false);
  });

  test('synchro en erreur (Firestore et Auth injoignables au rechargement) : l\'avertissement est là ; il disparaît quand la synchro reprend @critique', async ({ page, ouvrirAppli }, testInfo) => {
    await ouvrirAppli({ exercices: [{ titre: 'Alpha' }] });
    const uid = await connecter(page, adresse(testInfo.project.name, 'e2e-garde-erreur'));
    await attendreTitresCloud(uid, ['Alpha']);
    await page.context().route(emulateurs, (r) => r.abort('internetdisconnected'));
    await page.reload();
    await expect(pastille(page)).toHaveAttribute('data-etat', 'error', { timeout: 20_000 });
    await ajouterExercice(page, 'En erreur');   // un geste de l'utilisateur : sans lui, Chromium ne montre pas la boîte
    expect(await retient(page)).toBe(true);
    expect(await fermerAvecGarde(page, 'rester')).toEqual(['beforeunload']);
    await page.context().unroute(emulateurs);
    await attendreSynchro(page);
    await attendreTitresCloud(uid, ['Alpha', 'En erreur']);
    expect(await retient(page)).toBe(false);
  });
});
