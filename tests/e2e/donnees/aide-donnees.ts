// MODULE « donnees » — AIDES communes aux fichiers *.spec.ts du dossier (pas un test : le nom ne finit pas par .spec.ts).
// Vocabulaire de l'appli, observé en boîte noire (sondes Playwright, 16/12/2026) :
//   PARAMÈTRES › DONNÉES (onglet `.settings-tab`, boutons `.settings-action`) : carte « Espace de stockage » (chiffres calculés d'après les données, plafond « Plafond de TrainHub »), « Fichiers de l'application »,
//   puis « Sauvegarde » : « Sauvegardes de secours », « Exporter », « Importer » ; carte « Images » : « Réimporter des images… ».
//   EXPORTER : télécharge `trainhub-sauvegarde-AAAA-MM-JJ.json` (l'état + le journal des séances rangé dans `settings.sessionLog`). S'il y a des images, une boîte demande « Sans les images » / « Avec les images » :
//   « Avec » les écrit dans un dossier « images » choisi (`showDirectoryPicker`, Chrome / Edge) ou, sinon, dans `trainhub-images-AAAA-MM-JJ.zip` (dossier `images/` : « Espace - Titre - n.ext »).
//   IMPORTER : sélecteur de fichier → boîte « Importer cette sauvegarde ? » ; confirmer garde d'abord un instantané de secours (« Avant import d'un fichier JSON »), remplace l'état, repart d'un historique vierge.
//   SAUVEGARDES DE SECOURS (`.backups-panel`) : `trainhub.backups.v1` = 12 instantanés au plus { at, reason, count, json }, du plus récent au plus ancien ; Télécharger (`trainhub-secours-<at>.json`) / Restaurer.
//   CORBEILLE (`#trash-btn` ; au téléphone menu « ⋯ » › Corbeille ; `.trash-panel`) : `settings.trash` (50 au plus, le plus récent en tête), lignes `.backups-row` : « Exercice · … », « Dossier · … », « Espace · … (n exercices, m sessions) »,
//   « Session guidée · … » ; Restaurer, Supprimer définitivement, « Vider les plus anciens… » (7 / 30 / 90 jours), « Vider la corbeille » ; rappel au-delà de 20 exercices (`trainhub.trashRemind.v1`, 4 s après l'ouverture).
//   Le contenu des fichiers et des images vit dans IndexedDB (base `trainhub-files`, magasin `files`) ; les métadonnées sont dans l'état.
// Les téléchargements et les fichiers à importer sont FABRIQUÉS dans les tests (aucun fichier ignoré par git).
import type { Download, Locator, Page } from '@playwright/test';
import { expect } from '../support/fixtures';
import { etatFiche, exo, fiche, ouvrirTechnique, ouvrirChapitre, png, mp3, sansBlobIndexedDB, ajouterFichiers, ajouterFichier, journal } from '../fiche/aide-fiche';
import type { ExoFiche, FichierFabrique } from '../fiche/aide-fiche';
import { auTelephone, lireEtat, exerciceEnregistre, idExerciceDepart, message, corbeilleEnregistree, ouvrirMenu, actionExercice, annuler } from '../bibliotheque/aide-bibliotheque';
import { MAINT } from '../session/aide-session';

export { etatFiche, exo, fiche, ouvrirTechnique, ouvrirChapitre, png, mp3, sansBlobIndexedDB, ajouterFichiers, ajouterFichier, journal, auTelephone, lireEtat, exerciceEnregistre, idExerciceDepart, message, corbeilleEnregistree, actionExercice, annuler, MAINT };
export type { ExoFiche, FichierFabrique };

export const CLE_SECOURS = 'trainhub.backups.v1';
export const CLE_RAPPEL = 'trainhub.trashRemind.v1';
export const JOUR = 86_400_000;
/** « Aujourd'hui » de TOUS les tests du module : midi à Paris (même jour en UTC). La CI tourne à n'importe quelle heure, y compris entre 23 h et minuit UTC (déjà « demain » à Paris) :
 *  aucune date attendue ne doit dépendre de l'heure réelle. L'horloge de la page est posée là (`figerHorloge`, appelée en `beforeEach` de chaque fichier) et les données de départ s'y rapportent. */
export const MIDI = new Date('2026-12-16T12:00:00+01:00').getTime();
export const figerHorloge = (page: Page, heure: number | Date = MIDI) => page.clock.install({ time: heure });
/** Le jour « AAAA-MM-JJ » d'un instant, à Paris (le fuseau des tests, celui de l'appli). */
export const jourParis = (ts: number) => new Date(ts).toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });

// ---------------------------------------------------------------------------------------------------------------------------------
// États de départ
// ---------------------------------------------------------------------------------------------------------------------------------
/** Un espace « Basse » (id esp-0), un chapitre « Technique », des exercices simples ; `settings` : réglages bruts ajoutés à l'état (corbeille, sessions…). */
export function etatDonnees(exos: Array<string | ExoFiche>, settings: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) {
  const e: any = etatFiche(exos);
  e.updatedAt = MIDI;   // `etatFiche` date de l'heure réelle : ici tout se rapporte à l'horloge figée
  for (const c of e.instruments[0].categories) for (const x of c.exercises) if (x.updatedAt > MIDI) x.updatedAt = MIDI;
  if (Object.keys(settings).length) e.settings = settings;
  return Object.assign(e, extra);
}
/** Un exercice tel que la corbeille le garde. */
export const exoCorbeille = (titre: string, extra: Record<string, unknown> = {}) => ({ id: `x-${titre}`, title: titre, notes: '', fixedNotes: '', collapsed: true, links: [], files: [], images: [], favorite: false, archived: false, updatedAt: 1, ...extra });
/** Une entrée de corbeille « exercice » (rangé dans le chapitre ch-0 de l'espace esp-0, ou dans le dossier `dossier`). */
export const entreeExercice = (titre: string, joursEcoules = 0, extra: Record<string, unknown> = {}, donnees: Record<string, unknown> = {}) =>
  ({ id: `t-${titre}`, type: 'exercise', data: exoCorbeille(titre, donnees), instrumentId: 'esp-0', parentFolderId: null, deletedAt: MIDI - joursEcoules * JOUR, ...extra });
export const entreeDossier = (nom: string, exercices: string[], joursEcoules = 0, extra: Record<string, unknown> = {}) =>
  ({ id: `t-${nom}`, type: 'folder', data: { id: `f-${nom}`, name: nom, folders: [], exercises: exercices.map((t) => exoCorbeille(t)) }, instrumentId: 'esp-0', parentFolderId: null, deletedAt: MIDI - joursEcoules * JOUR, ...extra });
/** n exercices à la corbeille d'un coup (« Ex 1 »…) : sert au rappel et à la limite. */
export const corbeillePleine = (n: number, joursEcoules = 0) => Array.from({ length: n }, (_, i) => entreeExercice(`Ex ${i + 1}`, joursEcoules, { deletedAt: MIDI - joursEcoules * JOUR - i }));
export function seance(id: string, date: number, extra: Record<string, unknown> = {}) {
  return { v: 2, id, instrumentId: 'esp-0', date, endedAt: date + 600_000, totalSec: 600, plannedSec: 600, steps: [], ...extra };
}
/** Un mois du journal, rangé comme l'appli le fait (`trainhub.log.AAAA-MM`). */
export const moisJournal = (mois: string, records: unknown[], deleted: string[] = [], updatedAt = 1) => ({ [`trainhub.log.${mois}`]: JSON.stringify({ records, deleted, updatedAt }) });

// ---------------------------------------------------------------------------------------------------------------------------------
// Lecture de la mémoire
// ---------------------------------------------------------------------------------------------------------------------------------
export const secoursEnregistres = (page: Page): Promise<any[]> => page.evaluate((c) => JSON.parse(localStorage.getItem(c) || '[]'), CLE_SECOURS);
/** Un instantané de secours tout fait (la clé `trainhub.backups.v1` se pose via `reglages`). */
export const secours = (etat: unknown, raison: string, joursEcoules = 0, count = 0, at = MIDI - joursEcoules * JOUR) => ({ at, reason: raison, count, json: JSON.stringify(etat) });
export const reglageSecours = (...liste: unknown[]) => ({ [CLE_SECOURS]: JSON.stringify(liste) });
/** Les mois du journal rangés sur l'appareil : { 'AAAA-MM': { records, deleted, updatedAt } }. */
export const journalEnregistre = (page: Page): Promise<Record<string, { records: any[]; deleted: string[]; updatedAt: number }>> => page.evaluate(() => {
  const sortie: Record<string, any> = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (/^trainhub\.log\.\d{4}-\d{2}$/.test(k)) sortie[k.slice(13)] = JSON.parse(localStorage.getItem(k)!); }
  return sortie;
});
export const clesDeLaMemoire = (page: Page): Promise<string[]> => page.evaluate(() => Object.keys(localStorage));
/** Titres des exercices de l'état enregistré (tous espaces), dans l'ordre. */
export async function titresEnregistres(page: Page): Promise<string[]> {
  const e = await lireEtat(page);
  const sortie: string[] = [];
  const parcourir = (n: any) => { for (const x of n.exercises || []) sortie.push(x.title); for (const d of n.folders || []) parcourir(d); };
  for (const i of e?.instruments || []) for (const c of i.categories || []) parcourir(c);
  return sortie;
}
export async function attendreTitres(page: Page, attendus: string[]) {
  await expect.poll(() => titresEnregistres(page), { message: 'exercices enregistrés' }).toEqual(attendus);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// IndexedDB (contenu des fichiers et des images). Posé à la main : des octets bruts (`typeBlob` absent : WebKit-Linux refuse les Blob, voir ENV-FI-01, mais l'appli ne les lit pas pour les supprimer)
// ou un Blob (`typeBlob` : « image/png »…) quand l'appli doit relire le contenu (export des images).
// ---------------------------------------------------------------------------------------------------------------------------------
export async function rangerOctets(page: Page, id: string, octets: Buffer | number[], typeBlob?: string) {
  await page.evaluate(async ([cle, o, type]) => {
    const base: IDBDatabase = await new Promise((ok, ko) => { const r = indexedDB.open('trainhub-files', 1); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('files')) r.result.createObjectStore('files'); }; r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
    await new Promise<void>((ok, ko) => { const tx = base.transaction('files', 'readwrite'); const brut = new Uint8Array(o as number[]); tx.objectStore('files').put(type ? new Blob([brut], { type: type as string }) : brut.buffer, cle as string); tx.oncomplete = () => ok(); tx.onerror = () => ko(tx.error); });
    base.close();
  }, [id, Array.from(octets), typeBlob ?? ''] as const);
}
export const octetsRanges = (page: Page, id: string): Promise<boolean> => page.evaluate(async (cle) => {
  const base: IDBDatabase = await new Promise((ok, ko) => { const r = indexedDB.open('trainhub-files', 1); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('files')) r.result.createObjectStore('files'); }; r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
  const v = await new Promise<unknown>((ok, ko) => { const rq = base.transaction('files', 'readonly').objectStore('files').get(cle); rq.onsuccess = () => ok(rq.result); rq.onerror = () => ko(rq.error); });
  base.close();
  return v != null;
}, id);
export const idsRanges = (page: Page): Promise<string[]> => page.evaluate(async () => {
  const base: IDBDatabase = await new Promise((ok, ko) => { const r = indexedDB.open('trainhub-files', 1); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('files')) r.result.createObjectStore('files'); }; r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
  const cles = await new Promise<IDBValidKey[]>((ok, ko) => { const rq = base.transaction('files', 'readonly').objectStore('files').getAllKeys(); rq.onsuccess = () => ok(rq.result); rq.onerror = () => ko(rq.error); });
  base.close();
  return cles.map(String).sort();
});

// ---------------------------------------------------------------------------------------------------------------------------------
// Panneaux
// ---------------------------------------------------------------------------------------------------------------------------------
const exact = (t: string | RegExp) => (typeof t === 'string' ? new RegExp(`^${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) : t);
export const ligneReglage = (page: Page, titre: string | RegExp) => page.locator('.settings-action').filter({ has: page.locator('.settings-action-title', { hasText: exact(titre) }) });
/** Ouvre Paramètres › Données (le panneau est plein écran au téléphone). */
export async function ouvrirDonnees(page: Page) {
  if (!(await page.locator('.settings-panel').isVisible())) await page.getByRole('button', { name: 'Paramètres' }).click();
  await page.locator('.settings-tab').filter({ hasText: /^Données$/ }).click();
  await expect(ligneReglage(page, 'Exporter')).toBeVisible();
}
export const panneauCorbeille = (page: Page) => page.locator('.trash-panel');
export async function ouvrirCorbeille(page: Page) {
  if (await panneauCorbeille(page).isVisible()) return;
  if (auTelephone(page)) { await page.locator('#more-btn').click(); await page.getByRole('menuitem', { name: 'Corbeille' }).click(); }
  else await page.getByRole('button', { name: 'Corbeille' }).click();
  await expect(panneauCorbeille(page)).toBeVisible();
}
export const lignesCorbeille = (page: Page) => panneauCorbeille(page).locator('.backups-row');
export const libellesCorbeille = (page: Page) => lignesCorbeille(page).locator('.backups-when').allInnerTexts();
/** Attend (le panneau se redessine après chaque action) que la liste affiche exactement ces libellés. */
export const attendreLibelles = (page: Page, attendus: string[]) => expect.poll(() => libellesCorbeille(page), { message: 'libellés de la corbeille' }).toEqual(attendus);
export const ligneCorbeille = (page: Page, libelle: string | RegExp) => lignesCorbeille(page).filter({ has: page.locator('.backups-when', { hasText: libelle }) });
export const panneauSecours = (page: Page) => page.locator('.backups-panel').filter({ hasText: 'Sauvegardes de secours' });
export async function ouvrirSecours(page: Page) {
  await ouvrirDonnees(page);
  await ligneReglage(page, 'Sauvegardes de secours').click();
  await expect(panneauSecours(page)).toBeVisible();
}
export const lignesSecours = (page: Page) => panneauSecours(page).locator('.backups-row');
/** La boîte de dialogue de l'appli (confirmation, choix, alerte). */
export const boite = (page: Page) => page.locator('.app-dialog');
export const boutonBoite = (page: Page, nom: string | RegExp) => boite(page).getByRole('button', { name: nom });
/** Confirme la boîte ouverte (bouton d'action) et attend qu'elle se ferme. */
export async function confirmer(page: Page, nom: string | RegExp) {
  await boutonBoite(page, nom).click();
  await expect(boite(page)).toHaveCount(0);
}
export async function refuser(page: Page) {
  await boutonBoite(page, 'Annuler').click();
  await expect(boite(page)).toHaveCount(0);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Exporter / importer
// ---------------------------------------------------------------------------------------------------------------------------------
export type Fichier = { nom: string; octets: Buffer; texte: string; json: any };
export async function lireTelechargement(d: Download): Promise<Fichier> {
  const octets = await (await import('fs')).promises.readFile((await d.path())!);
  const texte = octets.toString('utf8');
  let json: any = null;
  try { json = JSON.parse(texte); } catch { /* pas du JSON (archive) */ }
  return { nom: d.suggestedFilename(), octets, texte, json };
}
/** Déclenche `action` et rend les fichiers téléchargés (au moins `n`, 1 par défaut ; attend le dernier). */
export async function telecharger(page: Page, action: () => Promise<unknown>, n = 1): Promise<Fichier[]> {
  const vus: Download[] = [];
  const ecoute = (d: Download) => vus.push(d);
  page.on('download', ecoute);
  try {
    await action();
    await expect.poll(() => vus.length, { message: `${n} téléchargement(s)` }).toBeGreaterThanOrEqual(n);
    return await Promise.all(vus.map(lireTelechargement));
  } finally { page.off('download', ecoute); }
}
/** Paramètres › Données › Exporter, sans images : le fichier JSON. */
export async function exporterJson(page: Page): Promise<Fichier> {
  await ouvrirDonnees(page);
  const [f] = await telecharger(page, () => ligneReglage(page, 'Exporter').click());
  return f;
}
export const fichierJson = (nom: string, contenu: unknown): FichierFabrique => ({ name: nom, mimeType: 'application/json', buffer: Buffer.from(typeof contenu === 'string' ? contenu : JSON.stringify(contenu)) });
/** Paramètres › Données › Importer : choisit `fichier` dans le vrai sélecteur de fichiers. */
export async function choisirPourImport(page: Page, fichier: FichierFabrique) {
  await ouvrirDonnees(page);
  const [choix] = await Promise.all([page.waitForEvent('filechooser'), ligneReglage(page, 'Importer').click()]);
  await choix.setFiles(fichier);
}
/** … puis confirme « Importer cette sauvegarde ? ». */
export async function importerEtConfirmer(page: Page, fichier: FichierFabrique) {
  await choisirPourImport(page, fichier);
  await expect(boite(page)).toContainText('Importer cette sauvegarde ?');
  await confirmer(page, 'Importer');
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Images exportées / réimportées
// ---------------------------------------------------------------------------------------------------------------------------------
/** Remplace `showDirectoryPicker` AVANT le chargement de l'appli. `absent` : le navigateur ne sait pas (Firefox, Safari) → archive ZIP ; `abandon` : l'utilisateur ferme le sélecteur (AbortError) ; `refus` : erreur
 *  quelconque → repli sur l'archive ; `dossier` : un faux dossier qui retient ce qu'on y écrit dans `window.__dossier` (nom → octets). */
export async function fauxSelecteurDeDossier(page: Page, mode: 'absent' | 'abandon' | 'refus' | 'dossier') {
  await page.addInitScript((m) => {
    const w = window as any;
    w.__dossier = {}; w.__selecteurAppele = 0;
    if (m === 'absent') { try { delete w.showDirectoryPicker; } catch { /* */ } w.showDirectoryPicker = undefined; return; }
    w.showDirectoryPicker = () => {
      w.__selecteurAppele++;
      if (m === 'abandon') return Promise.reject(Object.assign(new Error('annulé'), { name: 'AbortError' }));
      if (m === 'refus') return Promise.reject(Object.assign(new Error('refusé'), { name: 'SecurityError' }));
      const fichier = (nom: string) => ({ createWritable: async () => ({ write: async (b: Blob) => { w.__dossier[nom] = Array.from(new Uint8Array(await b.arrayBuffer())); }, close: async () => {} }) });
      const sous = { getFileHandle: async (nom: string) => fichier(nom) };
      return Promise.resolve({ getDirectoryHandle: async (nom: string) => { w.__dossier.__sousDossier = nom; return sous; } });
    };
  }, mode);
}
export type EntreeZip = { nom: string; octets: Buffer; crcOk: boolean };
const tableCrc = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export const crc32 = (b: Buffer) => { let c = 0xffffffff; for (const o of b) c = tableCrc[(c ^ o) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
/** Lit une archive ZIP sans compression (celle que fabrique l'appli) : le répertoire central, puis chaque entrée avec son CRC vérifié. */
export function lireZip(zip: Buffer): EntreeZip[] {
  const fin = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (fin < 0) throw new Error('pas une archive ZIP (fin de répertoire introuvable)');
  const total = zip.readUInt16LE(fin + 10);
  let p = zip.readUInt32LE(fin + 16);
  const sortie: EntreeZip[] = [];
  for (let i = 0; i < total; i++) {
    if (zip.readUInt32LE(p) !== 0x02014b50) throw new Error('répertoire central corrompu');
    const crc = zip.readUInt32LE(p + 16), taille = zip.readUInt32LE(p + 24), lNom = zip.readUInt16LE(p + 28), lExtra = zip.readUInt16LE(p + 30), lCom = zip.readUInt16LE(p + 32), decalage = zip.readUInt32LE(p + 42);
    const nom = zip.subarray(p + 46, p + 46 + lNom).toString('utf8');
    const debutDonnees = decalage + 30 + zip.readUInt16LE(decalage + 26) + zip.readUInt16LE(decalage + 28);
    const octets = zip.subarray(debutDonnees, debutDonnees + taille);
    sortie.push({ nom, octets, crcOk: crc32(octets) === crc });
    p += 46 + lNom + lExtra + lCom;
  }
  return sortie;
}
/** Ajoute directement l'image au magasin d'images (métadonnées sur l'exercice + octets dans IndexedDB) : plus fiable que l'interface sous WebKit-Linux. */
export function etatAvecImages(exos: Array<{ titre: string; images?: Array<{ id: string; name: string; type?: string; size: number }> }>, settings: Record<string, unknown> = {}) {
  return etatDonnees(exos.map((e) => ({ titre: e.titre, extra: { images: (e.images || []).map((m) => ({ type: 'image/png', addedAt: 1, ...m })) } })), settings);
}
export const boiteImages = (page: Page) => page.locator('.reimport-box');
/** Paramètres › Données › « Réimporter des images… » : choisit les fichiers dans le vrai sélecteur. */
export async function choisirImagesAReimporter(page: Page, ...fichiers: FichierFabrique[]) {
  await ouvrirDonnees(page);
  const [choix] = await Promise.all([page.waitForEvent('filechooser'), ligneReglage(page, 'Réimporter des images…').click()]);
  await choix.setFiles(fichiers);
}

/** Le texte d'un message (toast) qui apparaît puis disparaît : on l'enregistre dès qu'il est posé dans la page. À appeler avant l'action. */
export async function surveillerMessages(page: Page) {
  await page.evaluate(() => {
    const w = window as any; w.__messages = [];
    new MutationObserver((lots) => { for (const l of lots) for (const n of Array.from(l.addedNodes)) if (n instanceof HTMLElement && n.classList.contains('toast')) w.__messages.push(n.textContent); }).observe(document.body, { childList: true });
  });
}
export const messagesVus = (page: Page): Promise<string[]> => page.evaluate(() => (window as any).__messages || []);
export type { Locator, Page };

/** « Annuler » / « Rétablir » sont-ils actifs ? (boutons du haut ; menu « ⋯ » au téléphone). Le panneau Paramètres, s'il est ouvert, est refermé avant (il couvre la barre). */
export async function historique(page: Page): Promise<{ annuler: boolean; retablir: boolean }> {
  if (auTelephone(page)) {
    await page.locator('#more-btn').click();
    const r = { annuler: await page.getByRole('menuitem', { name: 'Annuler', exact: true }).isEnabled(), retablir: await page.getByRole('menuitem', { name: 'Rétablir', exact: true }).isEnabled() };
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menuitem', { name: 'Annuler', exact: true })).toBeHidden();
    return r;
  }
  return { annuler: await page.locator('#undo-btn').isEnabled(), retablir: await page.locator('#redo-btn').isEnabled() };
}
/** Referme le panneau (Paramètres, Corbeille, Secours) ouvert : Échap. */
export async function fermerPanneau(page: Page) {
  await page.keyboard.press('Escape');
  await expect(page.locator('.settings-panel, .trash-panel, .backups-panel')).toHaveCount(0);
}

/** Même arrondi que l'appli pour les tailles (fmtStorage) : « 850 o », « 12 Ko », « 2,4 Mo », « 12 Mo », « 1,25 Go ». */
export function taille(b: number): string {
  const n = (x: number, d: number) => x.toFixed(d).replace('.', ',');
  if (b < 1024) return `${b} o`;
  if (b < 1024 * 1024) return `${Math.round(b / 1024)} Ko`;
  if (b < 1024 * 1024 * 1024) return `${n(b / (1024 * 1024), b < 10 * 1024 * 1024 ? 1 : 0)} Mo`;
  return `${n(b / (1024 * 1024 * 1024), 2)} Go`;
}
export const octetsUtf8 = (texte: string) => Buffer.byteLength(texte, 'utf8');
/** Rangée d'une pièce jointe ou d'une image dans l'état (métadonnées seules). */
export const meta = (id: string, nom: string, type: string, size: number, extra: Record<string, unknown> = {}) => ({ id, name: nom, type, size, addedAt: 1, ...extra });
/** Paramètres › Données : la carte « Espace de stockage » et ses lignes. */
export const carteStockage = (page: Page) => page.locator('.settings-storage');
export const ligneStockage = (page: Page, nom: string | RegExp) => carteStockage(page).locator('.settings-storage-row').filter({ has: page.locator('.settings-storage-name', { hasText: typeof nom === 'string' ? new RegExp(`^${nom.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`) : nom }) });
export const tailleLigne = (l: Locator) => l.locator('.settings-storage-size');
/** Panneau « Fichiers de l'application ». */
export const panneauFichiers = (page: Page) => page.locator('.gs-files-panel');
export const lignesFichiers = (page: Page) => panneauFichiers(page).locator('.gs-files-row');
export const nomsFichiers = (page: Page) => lignesFichiers(page).locator('.gs-files-name').allInnerTexts();
export async function ouvrirFichiers(page: Page) {
  await ouvrirDonnees(page);
  await page.locator('.settings-files-btn').click();
  await expect(panneauFichiers(page)).toBeVisible();
}
export const ongletFichiers = (page: Page, nom: RegExp | string) => panneauFichiers(page).locator('.gs-hist-tab').filter({ hasText: nom });

/** Confirme la suppression d'un exercice (boîte « Supprimer « … » ? »). */
export async function confirmerSuppression(page: Page) {
  await boutonBoite(page, 'Supprimer').click();
  await expect(boite(page)).toHaveCount(0);
}
