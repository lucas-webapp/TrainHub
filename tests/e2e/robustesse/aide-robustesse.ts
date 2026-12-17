// MODULE « robustesse » — AIDES communes aux fichiers *.spec.ts du dossier (pas un test : le nom ne finit pas par .spec.ts).
// Grandes quantités de données fabriquées pour l'occasion (états, journaux), lecture de l'état enregistré, sondes d'erreurs de page.
import type { BrowserContext, Page } from '@playwright/test';
import { expect } from '../support/fixtures';
import { AUTH, PROJET, exigerProjetDemo } from '../support/emulateurs';
import { documents } from '../synchro/aide-synchro';
import { etatBibliotheque, type ChapitreDepart, type EspaceDepart } from '../bibliotheque/aide-bibliotheque';
import { journalStats, paris, type Seance } from '../statistiques/aide-statistiques';

/** L'instant de référence des tests de ce module : jamais l'heure réelle (la CI tourne à toute heure, Paris est parfois déjà « demain »). */
export const MAINTENANT_RO = new Date('2026-11-26T10:00:00+01:00');
export const figerHorloge = (page: Page) => page.clock.setFixedTime(MAINTENANT_RO);

/** Une très grande bibliothèque : `chapitres` chapitres, chacun avec `dossiers` dossiers de `exercices` exercices (+ autant d'exercices à la racine du chapitre).
 *  Titres uniques « Exercice 0042 » (numérotés dans l'ordre de création), notes de `lettresNotes` caractères pour grossir le document. */
export function grandeBibliotheque(o: { chapitres: number; dossiers: number; exercices: number; lettresNotes?: number }): EspaceDepart[] {
  let n = 0;
  const notes = (i: number) => o.lettresNotes ? `Note ${i} ` + 'abcdefghij '.repeat(Math.ceil(o.lettresNotes / 11)).slice(0, o.lettresNotes) : '';
  const exos = () => Array.from({ length: o.exercices }, () => { const i = ++n; return { titre: `Exercice ${String(i).padStart(5, '0')}`, notes: notes(i) }; });
  const chapitres: ChapitreDepart[] = Array.from({ length: o.chapitres }, (_, c) => ({
    nom: `Chapitre ${c + 1}`,
    exercices: exos(),
    dossiers: Array.from({ length: o.dossiers }, (_, d) => ({ nom: `Dossier ${c + 1}-${d + 1}`, exercices: exos() })),
  }));
  return [{ nom: 'Basse', chapitres }];
}
/** Nombre d'exercices d'une grande bibliothèque. */
export const totalExercices = (o: { chapitres: number; dossiers: number; exercices: number }) => o.chapitres * (o.dossiers + 1) * o.exercices;

/** `n` séances réparties sur janvier → novembre 2026 (jamais après `MAINTENANT_RO`), 1 à 3 exercices chacune, tirés dans les premiers exercices de la bibliothèque. */
export function grandJournal(n: number, espaces: EspaceDepart[], maj = 1): Record<string, string> {
  const titres = espaces[0].chapitres[0].exercices!.map((e) => typeof e === 'string' ? e : e.titre);
  const seances: Seance[] = Array.from({ length: n }, (_, i) => {
    const mois = (i % 11) + 1, jour = ((i * 7) % 28) + 1, heure = 8 + (i % 12);
    const quand = `2026-${String(mois).padStart(2, '0')}-${String(jour).padStart(2, '0')} ${String(heure).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}`;
    const pas = Array.from({ length: 1 + (i % 3) }, (_, j) => ({ ex: titres[(i + j) % titres.length], min: 3 + ((i + j) % 8), chap: 'Chapitre 1' }));
    return { quand, pas, id: `gros-${i}` };
  });
  const brut = journalStats(seances, espaces);
  // `maj` : date de dernière modification de chaque mois (1 = « déjà envoyé / ancien », une date récente = séances à envoyer au cloud à la connexion).
  return Object.fromEntries(Object.entries(brut).map(([k, v]) => [k, JSON.stringify({ ...JSON.parse(v), updatedAt: maj })]));
}

/** Les erreurs de page (exceptions non rattrapées) notées depuis maintenant ; à relire avec `.liste`. `ignorer` : messages sans intérêt pour le test (WebKit signale comme erreur de page un échec réseau du SDK
 *  Firestore — « … due to access control checks » — quand le test coupe volontairement le réseau ou supprime le compte). */
export function surveillerErreurs(page: Page, ignorer?: RegExp) {
  const liste: string[] = [];
  page.on('pageerror', (e) => { const m = String(e.message || e); if (!ignorer?.test(m)) liste.push(m); });
  return { liste };
}
export const ECHEC_RESEAU_WEBKIT = /due to access control checks|Load failed/;

/** Un chapitre créé par l'interface (colonne latérale à l'ordinateur, bouton « Ajouter un grand chapitre » au téléphone). */
export async function creerChapitre(page: Page, nom: string) {
  if ((page.viewportSize()?.width ?? 1440) <= 700) {
    await page.getByTitle('Ajouter un grand chapitre').click();
    const saisie = page.getByRole('dialog').getByRole('textbox');
    await saisie.fill(nom);
    await saisie.press('Enter');
  } else {
    const champ = page.getByPlaceholder('Nouveau chapitre…');
    await champ.fill(nom);
    await champ.press('Enter');
  }
}

/** Un fichier « PDF » de `octets` octets au contenu reconnaissable (chaque octet dépend de sa position : un morceau perdu ou permuté se voit). */
export function grosFichier(nom: string, octets: number) {
  const tete = Buffer.from('%PDF-1.4\n');
  const corps = Buffer.alloc(octets - tete.length);
  for (let i = 0; i < corps.length; i++) corps[i] = (i * 7 + (i >> 8)) & 0xff;
  return { name: nom, mimeType: 'application/pdf', buffer: Buffer.concat([tete, corps]) };
}

/** La grande bibliothèque des tests (3 850 exercices, ≈ 0,93 Mo de JSON : juste sous la limite de 1 Mio d'un document Firestore) et son journal (3 000 séances, ≈ 2 Mo). */
export const GRANDE = { chapitres: 5, dossiers: 10, exercices: 70, lettresNotes: 70 };
export const NB_SEANCES = 3000;
/** Minutes réellement passées dans les `n` séances de `grandJournal` (même formule que le générateur). */
export function minutesDuJournal(n: number): number {
  let total = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < 1 + (i % 3); j++) total += 3 + ((i + j) % 8);
  return total;
}
/** « 650 h 00 », comme l'appli affiche un temps total. */
export const heuresMinutes = (min: number) => `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`;

// ---------------------------------------------------------------------------------------------------------------------------------
// Coupures de réseau et jeton d'identité (émulateurs seulement)
// ---------------------------------------------------------------------------------------------------------------------------------

const FLUX_ECRITURE = /127\.0\.0\.1:8180\/google\.firestore\.v1\.Firestore\/Write\/channel/;
/** Coupe le réseau du contexte PENDANT l'envoi d'un fichier de plusieurs morceaux : la première requête d'écriture qui contient des morceaux (`trainhub-file-…`) passe ; quand un morceau est arrivé dans le cloud et
 *  que l'appli en envoie d'autres, le réseau est coupé et cette requête interrompue. `declenchee` se résout à ce moment. `rebrancher()` rend le réseau. */
export async function couperPendantEnvoiDeFichier(context: BrowserContext, uid: string) {
  let vues = 0, fait = false;
  let declencher!: () => void;
  const declenchee = new Promise<void>((r) => { declencher = r; });
  const gestionnaire = async (route: any) => {
    const corps: string = route.request().postData() || '';
    if (fait || !/trainhub-file-[\w]+-\d+/.test(corps)) return route.fallback();
    if (++vues === 1) return route.fallback();
    await expect.poll(async () => (await documents(uid)).filter((d) => d.startsWith('trainhub-file-')).length, { message: 'un premier morceau est arrivé dans le cloud', timeout: 20_000 }).toBeGreaterThan(0);
    fait = true;
    await context.setOffline(true);
    declencher();
    return route.abort('internetdisconnected');
  };
  await context.route(FLUX_ECRITURE, gestionnaire);
  return {
    declenchee,
    rebrancher: async () => { await context.unroute(FLUX_ECRITURE, gestionnaire); await context.setOffline(false); },
  };
}

/** Rend le jeton d'identité de la page périmé (date d'expiration passée, dans la mémoire IndexedDB de Firebase Auth) : à la prochaine ouverture le SDK doit en demander un nouveau. */
export function perimerJeton(page: Page): Promise<number> {
  return page.evaluate(() => new Promise<number>((resolve, reject) => {
    const ouverture = indexedDB.open('firebaseLocalStorageDb');
    ouverture.onerror = () => reject(new Error('IndexedDB Firebase Auth illisible'));
    ouverture.onsuccess = () => {
      const tx = ouverture.result.transaction('firebaseLocalStorage', 'readwrite'), magasin = tx.objectStore('firebaseLocalStorage');
      const tout = magasin.getAll();
      let n = 0;
      tout.onsuccess = () => { for (const o of tout.result) if (o.value?.stsTokenManager) { o.value.stsTokenManager.expirationTime = Date.now() - 3_600_000; magasin.put(o); n++; } };
      tx.oncomplete = () => resolve(n);
      tx.onerror = () => reject(new Error('écriture refusée'));
    };
  }));
}
/** Supprime le compte fictif dans l'émulateur Auth : son jeton de renouvellement n'est plus valable (comme un compte révoqué ou une session expirée côté serveur). */
export async function supprimerCompteFictif(uid: string) {
  exigerProjetDemo();
  const r = await fetch(`http://${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJET}/accounts:delete`, { method: 'POST', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ localId: uid }) });
  if (!r.ok) throw new Error(`Compte fictif non supprimé : ${r.status}`);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Attentes patientes : ce module envoie de gros documents ; sous la charge de la matrice complète, WebKit met parfois plus de 30 s à acquitter une écriture
// ---------------------------------------------------------------------------------------------------------------------------------
import { lancerConnexion, pastille, pilule } from '../synchro/aide-synchro';
export const attendreSynchro = (page: Page) => expect(pastille(page)).toHaveAttribute('data-etat', 'synced', { timeout: 60_000 });
/** Connecte la page (compte fictif de l'émulateur) et attend « Synchronisé » jusqu'à 60 s ; rend l'uid. */
export async function connecter(page: Page, email: string, nom = 'Testeur E2E'): Promise<string> {
  const uid = await lancerConnexion(page, email, nom);
  await expect(pilule(page)).toBeVisible({ timeout: 20_000 });
  await attendreSynchro(page);
  return uid;
}
