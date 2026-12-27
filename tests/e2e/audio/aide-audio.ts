// MODULE « audio » — AIDES communes aux fichiers *.spec.ts du dossier (pas un test : le nom ne finit pas par .spec.ts).
// Vocabulaire de l'appli, observé en boîte noire (playwright-cli et sondes Playwright, 13/12/2026) :
//   LECTEUR : « Outils › Lecteur audio » (v306 ; `#audio-btn` reste dans la page, masqué) ; fenêtre flottante `.audio-panel` (non modale, déplaçable) OU barre épinglée `#audio-dock` (punaise `.audio-pin`) ; le contenu
//   (`.audio-player`) est le même : nom du morceau (titre), « Modifier le son », punaise, ✕ « Fermer le lecteur » (arrête la lecture), onglets `.audio-tab` (aperçu en italique `.preview`, fixe sinon ;
//   ✕ `.audio-tab-x`), jauge « Position dans le morceau », horloges `.audio-clock` / `.audio-clock-total`, transport (Recommencer, −5 s, Lecture/Pause, +5 s, Stop, Boucle, Enchaîner), « Couper / rétablir le son »,
//   « Volume », « Vitesse de lecture » (25 à 150 %, pas de 5, − / +, clic sur « 100 % » = vitesse normale). Il n'y a qu'UN `<audio>` (dans `.audio-host`) : c'est lui qu'on interroge.
//   Mémoire : `trainhub.audioList.v1` (onglets fixes + position de l'onglet), `trainhub.audioMode` (« dock » si épinglé), `trainhub.audioVol`, `trainhub.audioRate`, `trainhub.audioLoop`, `trainhub.audioChain`,
//   `trainhub.audioLog.v1` (journal du son : lignes « lecteur audio : lecture — … »).
//   « MODIFIER LE SON » (`.audio-edit-panel`, fenêtre flottante) : la même bande d'onde que l'enregistreur (`recMountWave`) + « Nom du nouveau fichier », « Où ranger le son modifié »
//   (Nouveau fichier / Remplacer fichier / Autre exercice…), « Qualité du MP3 », « Adoucir le début et la fin (5 ms) », Enregistrer.
//   ENREGISTREUR (`#rec-btn`, `.recorder-panel`) : « Enregistrer une prise » → « Arrêter l'enregistrement » → la prise s'édite (même bande d'onde), « Où ranger l'enregistrement », Supprimer, Enregistrer.
//   ACCORDEUR (`#tuner-btn`, `.tuner-panel`) : démarre le micro tout seul ; `.tuner-display` (note, « ±0 cents · 440.0 Hz »), `.tuner-source` (« Source : Microphone (…) » ou « Carte son (…) »).
// On vérifie l'ÉTAT (bouton, horloge, éléments `<audio>` espionnés, mémoire, journal du son), jamais le son lui-même.
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { Locator, Page } from '@playwright/test';
import { expect } from '../support/fixtures';
import { etatFiche, exo, fiche, mp3, ouvrirTechnique, ajouterFichier, ajouterFichiers, ajouterLien, puceLien, ouvrirOnglet, sansBlobIndexedDB } from '../fiche/aide-fiche';
import type { FichierFabrique } from '../fiche/aide-fiche';
import { auTelephone, lireEtat, exerciceEnregistre, idExerciceDepart, ouvrirMenu, menuContextuel, choisirAction } from '../bibliotheque/aide-bibliotheque';

export { etatFiche, exo, fiche, mp3, ouvrirTechnique, ajouterFichier, ajouterFichiers, ajouterLien, puceLien, ouvrirOnglet, sansBlobIndexedDB, auTelephone, lireEtat, exerciceEnregistre, idExerciceDepart, ouvrirMenu, menuContextuel, choisirAction };
export type { FichierFabrique };

// ---------------------------------------------------------------------------------------------------------------------------------
// Fichiers sons de test
// ---------------------------------------------------------------------------------------------------------------------------------
const MEDIA = path.join(__dirname, '..', '..', 'playwright', 'media');
/** Le MP3 de test des bancs : 8 s, stéréo, 3 s d'« intro » très douce puis 5 notes de 1 s (tests/playwright/make_mp3.js). */
export const DUREE_PISTE = 8;
export function piste(nom = 'backing_test.mp3'): FichierFabrique {
  return { name: nom, mimeType: 'audio/mpeg', buffer: fs.readFileSync(path.join(MEDIA, 'backing_test.mp3')) };
}
/** L'adresse (servie par le serveur de test) d'un son du dossier `tests/playwright/media`, pour un onglet « lien » : marche aussi sur WebKit-Linux (pas d'IndexedDB à remplir). */
export const urlMedia = (page: Page, nom = 'backing_test.mp3') => new URL(`/tests/playwright/media/${nom}`, page.url() && page.url() !== 'about:blank' ? page.url() : 'http://127.0.0.1:8937/').href;
export const URL_DEFAUT = 'http://127.0.0.1:8937/tests/playwright/media/backing_test.mp3';
export const NOTE_PIANO = 'http://127.0.0.1:8937/audio/piano/C2.mp3';   // 22 s

/** Un exercice dont la fiche porte des LIENS vers des sons (adresses servies par le serveur de test), sans passer par la saisie : `{ nom, fichier }` → chip « nom ». */
export function etatAvecLiens(baseURL: string, liens: PisteLien[], titre = 'Gamme') {
  return etatFiche([{ titre, extra: { links: liens.map((l, i) => ({ id: `l${i}`, label: l.nom, url: urlDePiste(baseURL, l) })) } }]);
}
/** Liste de lecture retenue (`trainhub.audioList.v1`) faite de liens : à passer dans `reglages` de `ouvrirAppli`. `baseURL` = celui du projet (jamais écrit en dur). */
/** ENV-AU-01 / ENV-AU-04 : le WebKit de Playwright pour Linux (GStreamer) annonce une durée de 0 à `loadedmetadata` (la vraie n'arrive qu'à `canplay`, sans nouvel événement `durationchange`), et un déplacement dans un fichier servi
 *  sans « Range » (le serveur de test) y déclenche parfois une erreur média : la durée totale s'affiche « 0:00 » jusqu'à la première lecture, et les positions demandées avant le chargement complet sont ramenées à 0 ou provoquent un arrêt.
 *  Les tests qui se déplacent dans un morceau ne sont donc pas fiables sur webkit / tablette / mobile-iphone sous Linux ; à rejouer sur Safari (macOS) et sur iPhone. */
export function sansDeplacementWebKit(test: { fixme: (condition: boolean, description: string) => void }, browserName: string) {
  test.fixme(browserName === 'webkit' && process.platform === 'linux', 'ENV-AU-01 : WebKit sous Linux : durée à 0 au chargement et déplacement dans le morceau peu fiable (serveur de test sans Range) ; à rejouer sur Safari / iPhone.');
}
/** Adresse d'un son de test : `fichier` est un nom du dossier `tests/playwright/media` (SEULS `backing_test.mp3` et `long_11min.mp3` sont dans le dépôt : les autres fichiers de ce dossier sont des sorties des bancs, ignorées par git, absentes en CI) ou « piano:C2.mp3 » pour une note de `audio/piano/`. */
export const urlDePiste = (baseURL: string, p: { fichier?: string; url?: string }) => p.url ?? new URL(p.fichier?.startsWith('piano:') ? `/audio/piano/${p.fichier.slice(6)}` : `/tests/playwright/media/${p.fichier ?? 'backing_test.mp3'}`, baseURL).href;
export type PisteLien = { nom: string; fichier?: string; url?: string; rate?: number | null };
export function listeDeLiens(baseURL: string, pistes: PisteLien[], index = 0) {
  const tracks = pistes.map((p) => ({ kind: 'link', url: urlDePiste(baseURL, p), name: p.nom, rate: p.rate ?? null }));
  return { 'trainhub.audioList.v1': JSON.stringify({ index, tracks }) };
}

/** Sert les sons de test avec les en-têtes `Accept-Ranges` / `206 Partial Content` : le serveur de test (scripts/serveur-test.cjs) ne les connaît pas, et sans eux Chromium ne peut pas se déplacer dans un fichier lu
 *  depuis une adresse (sa jauge « Position dans le morceau » resterait au début). Un vrai site de fichiers audio les sert. `introuvable` : adresses qui répondent 404 ; `faux` : adresses qui répondent 200 avec des octets
 *  qui ne sont pas du son (le navigateur refuse de les décoder). Doit être appelé avant d'ouvrir l'appli. */
export async function servirLesSons(page: Page) {
  // Firefox et WebKit se déplacent très bien dans un fichier servi sans Range (le serveur de test) ; WebKit, lui, ne rend plus la durée connue quand la réponse passe par une route de test (mesuré le 13/12/2026) :
  // seul Chromium (et Edge, Android) reçoit les réponses Range.
  const range = page.context().browser()?.browserType().name() === 'chromium';
  const racine = path.join(__dirname, '..', '..', '..');
  await page.context().route(/^http:\/\/127\.0\.0\.1:\d+\/(tests\/playwright\/media|audio\/piano|__sons__)\/[\w.%-]+$/, async (route) => {
    const chemin = decodeURIComponent(new URL(route.request().url()).pathname);
    if (chemin.startsWith('/__sons__/absent')) return route.fulfill({ status: 404, contentType: 'text/plain', body: 'introuvable' });
    if (chemin.startsWith('/__sons__/faux')) return route.fulfill({ status: 200, contentType: 'audio/mpeg', body: Buffer.alloc(4096, 7) });
    if (!range) return route.fallback();
    let corps: Buffer;
    try { corps = fs.readFileSync(path.join(racine, chemin)); } catch { return route.fulfill({ status: 404, body: 'introuvable' }); }
    const demande = route.request().headers()['range'];
    const m = demande && /^bytes=(\d*)-(\d*)$/.exec(demande);
    const en_tetes = { 'Accept-Ranges': 'bytes', 'Content-Type': 'audio/mpeg' };
    if (!m) return route.fulfill({ status: 200, headers: { ...en_tetes, 'Content-Length': String(corps.length) }, body: corps });
    const debut = m[1] ? Number(m[1]) : Math.max(0, corps.length - Number(m[2]));
    const fin = m[1] && m[2] ? Math.min(Number(m[2]), corps.length - 1) : corps.length - 1;
    return route.fulfill({ status: 206, headers: { ...en_tetes, 'Content-Range': `bytes ${debut}-${fin}/${corps.length}`, 'Content-Length': String(fin - debut + 1) }, body: corps.subarray(debut, fin + 1) });
  });
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Espion des API audio (posé AVANT le chargement de l'appli)
// ---------------------------------------------------------------------------------------------------------------------------------
export type OptionsEspion = {
  /** `refuse` : getUserMedia refuse (NotAllowedError) ; `absent` : pas de navigator.mediaDevices ; `introuvable` : NotFoundError ; `occupe` : NotReadableError ; `normal` (défaut) : le faux micro du navigateur. */
  micro?: 'normal' | 'refuse' | 'absent' | 'introuvable' | 'occupe' | 'tonalite';
  /** Avec `micro: 'tonalite'` : le « micro » est un sinus fabriqué dans la page (Web Audio) à cette fréquence — le même dans TOUS les navigateurs, WebKit compris, et qu'un test peut changer (`jouerNote`) ou couper (`silence`). */
  hz?: number;
  /** Remplace le nom du périphérique que l'appli lit sur la piste (`track.label`) : pour jouer le cas « carte son USB ». */
  libelle?: string;
};
/** Observe, sans rien changer au comportement : les appels de lecture / pause / vitesse / boucle / volume sur les éléments média, les contextes audio créés, les appels à getUserMedia et l'arrêt de leurs pistes. */
export async function espionnerSon(page: Page, options: OptionsEspion = {}) {
  await page.addInitScript((o) => {
    const esp: any = (window as any).__esp = { evts: [], contextes: 0, gum: [], flux: [], media: [], micro: o.micro || 'normal' };
    const note = (t: string, v?: unknown) => esp.evts.push({ t, v });
    const MP: any = (window as any).HTMLMediaElement?.prototype;
    if (MP) {
      const play = MP.play; MP.play = function (...a: any[]) { note('play'); return play.apply(this, a); };
      const pause = MP.pause; MP.pause = function (...a: any[]) { note('pause'); return pause.apply(this, a); };
      for (const k of ['playbackRate', 'volume', 'loop', 'src']) {
        const d = Object.getOwnPropertyDescriptor(MP, k);
        if (d && d.set) Object.defineProperty(MP, k, { configurable: true, enumerable: d.enumerable, get() { return d.get!.call(this); }, set(v) { note(k, v); d.set!.call(this, v); } });
      }
    }
    for (const nom of ['AudioContext', 'webkitAudioContext']) {
      const C = (window as any)[nom];
      if (!C) continue;
      const Faux: any = function (this: any, ...a: any[]) { esp.contextes++; return Reflect.construct(C, a, Faux); };
      Faux.prototype = C.prototype;
      Object.setPrototypeOf(Faux, C);
      (window as any)[nom] = Faux;
    }
    // Les événements de l'élément audio du lecteur, observés en capture sur le document (ils ne remontent pas) : pour comprendre un affichage qui ne suit pas l'élément.
    for (const ev of ['loadstart', 'loadedmetadata', 'durationchange', 'loadeddata', 'canplay', 'timeupdate', 'seeked', 'play', 'pause', 'ended', 'error', 'emptied']) {
      document.addEventListener(ev, (e) => { const a = e.target as HTMLMediaElement; if (a && a.tagName === 'AUDIO' && (esp.media.length < 400)) esp.media.push(`${ev}:${Number.isFinite(a.duration) ? a.duration.toFixed(2) : a.duration}:${a.currentTime.toFixed(2)}`); }, true);
    }
    const BA: any = (window as any).BaseAudioContext?.prototype ?? (window as any).AudioContext?.prototype;
    if (BA?.createBufferSource) { const cree = BA.createBufferSource; BA.createBufferSource = function (...a: any[]) { note('source'); return cree.apply(this, a); }; }
    const md: any = navigator.mediaDevices;
    if (o.micro === 'absent') { Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true }); }
    else if (md && md.getUserMedia) {   // `window.__esp.micro` se change en cours de test (le micro « revient » : voir `retablirMicro`)
      const gum = md.getUserMedia.bind(md);
      md.getUserMedia = async (contraintes: any) => {
        esp.gum.push(contraintes);
        const erreur = { refuse: ['NotAllowedError', 'Permission denied'], introuvable: ['NotFoundError', 'Requested device not found'], occupe: ['NotReadableError', 'Could not start audio source'] } as any;
        if (erreur[esp.micro]) throw new DOMException(erreur[esp.micro][1], erreur[esp.micro][0]);
        let flux: MediaStream;
        if (esp.micro === 'tonalite') {
          const C = (window as any).AudioContext || (window as any).webkitAudioContext;
          const ctx = new C(); const osc = ctx.createOscillator(); const gain = ctx.createGain(); const dest = ctx.createMediaStreamDestination();
          osc.type = 'sine'; osc.frequency.value = esp.hz ?? o.hz ?? 440; gain.gain.value = esp.niveau ?? 0.5;
          osc.connect(gain); gain.connect(dest); osc.start();
          try { await ctx.resume(); } catch { /* le contexte démarre au prochain geste */ }
          esp.tone = { ctx, osc, gain }; flux = dest.stream;
        } else flux = await gum(contraintes);
        esp.flux.push(flux);
        if (o.libelle) for (const p of flux.getAudioTracks()) Object.defineProperty(p, 'label', { value: o.libelle, configurable: true });
        return flux;
      };
    }
  }, options);
}
export type Evt = { t: string; v?: unknown };
/** Le micro redevient normal (le faux micro du navigateur) : l'utilisateur vient d'autoriser l'accès, de débrancher le casque qui occupait l'entrée… */
export const retablirMicro = (page: Page) => page.evaluate(() => { (window as any).__esp.micro = 'normal'; });
/** Avec `micro: 'tonalite'` : change la note jouée au « micro » (Hz). */
export const jouerNote = async (page: Page, hz: number) => { await page.waitForFunction(() => (window as any).__esp?.tone); await page.evaluate((f) => { const t = (window as any).__esp.tone; t.osc.frequency.value = f; (window as any).__esp.hz = f; t.gain.gain.value = 0.5; }, hz); };
/** Avec `micro: 'tonalite'` : le « micro » se tait. */
export const silence = async (page: Page) => { await page.waitForFunction(() => (window as any).__esp?.tone); await page.evaluate(() => { (window as any).__esp.tone.gain.gain.value = 0; }); };
export const evenements = (page: Page, type?: string): Promise<Evt[]> => page.evaluate((t) => ((window as any).__esp?.evts ?? []).filter((e: Evt) => !t || e.t === t), type);
export const nbContextes = (page: Page): Promise<number> => page.evaluate(() => (window as any).__esp?.contextes ?? 0);
/** Nombre de pistes du micro encore actives (readyState « live ») parmi tous les flux demandés par la page. */
export const pistesMicroActives = (page: Page): Promise<number> => page.evaluate(() => ((window as any).__esp?.flux ?? []).reduce((n: number, f: MediaStream) => n + f.getTracks().filter((t) => t.readyState === 'live').length, 0));
export const appelsMicro = (page: Page): Promise<any[]> => page.evaluate(() => (window as any).__esp?.gum ?? []);

// ---------------------------------------------------------------------------------------------------------------------------------
// Lecteur : ce qu'on voit, ce que fait l'élément <audio>
// ---------------------------------------------------------------------------------------------------------------------------------
/** Une entrée du menu « Outils » (bouton « Outils de musique » de la barre du haut) : l'enregistreur et le lecteur audio y sont depuis la v306. */
export const boutonOutils = (page: Page) => page.getByRole('button', { name: /^Outils de musique/ });
export async function parLesOutils(page: Page, entree: string) { await boutonOutils(page).click(); await page.getByRole('menuitem', { name: entree, exact: true }).click(); }
/** « Outils › Lecteur audio ». */
export const ouvrirLecteur = (page: Page) => parLesOutils(page, 'Lecteur audio');
export const boite = (page: Page) => page.locator('.audio-player');
export const flottant = (page: Page) => page.locator('.audio-panel');
export const barre = (page: Page) => page.locator('#audio-dock');
export const titreLecteur = (page: Page) => boite(page).locator('.audio-title');
/** Les onglets VISIBLES (la barre d'onglets n'apparaît qu'à partir de deux morceaux) ; `tousOnglets` compte aussi ceux de la barre masquée. */
export const onglets = (page: Page) => boite(page).getByRole('tab');
export const tousOnglets = (page: Page) => boite(page).locator('.audio-tab');
export const ongletActif = (page: Page) => boite(page).locator('.audio-tab.active');
export const jauge = (page: Page) => boite(page).getByRole('slider', { name: 'Position dans le morceau' });
export const horloge = (page: Page) => boite(page).locator('.audio-clock:not(.audio-clock-total)');
export const duree = (page: Page) => boite(page).locator('.audio-clock-total');
export const bouton = (page: Page, nom: string | RegExp) => boite(page).getByRole('button', { name: nom, exact: typeof nom === 'string' });
export const lecture = (page: Page) => boite(page).locator('button.audio-play');
export const recommencer = (page: Page) => bouton(page, 'Recommencer depuis le début');
export const reculer = (page: Page) => bouton(page, 'Reculer de 5 secondes');
export const avancer = (page: Page) => bouton(page, 'Avancer de 5 secondes');
export const arreter = (page: Page) => bouton(page, /^Stop/);
export const boucle = (page: Page) => bouton(page, /^Répéter le morceau en boucle/);
export const enchainer = (page: Page) => bouton(page, /^Enchaîner/);
export const muet = (page: Page) => bouton(page, 'Couper / rétablir le son');
export const volume = (page: Page) => boite(page).getByRole('slider', { name: 'Volume', exact: true });
export const texteVolume = (page: Page) => boite(page).locator('.audio-ctl-val').first();
export const vitesse = (page: Page) => boite(page).getByRole('slider', { name: 'Vitesse de lecture' });
export const texteVitesse = (page: Page) => boite(page).locator('.audio-player-rate-txt');
export const ralentir = (page: Page) => bouton(page, 'Ralentir de 5 %');
export const accelerer = (page: Page) => bouton(page, 'Accélérer de 5 %');
export const vitesseNormale = (page: Page) => bouton(page, /^Vitesse normale/);
export const punaise = (page: Page) => boite(page).locator('button.audio-pin:not(.audio-edit-sound)');
export const fermer = (page: Page) => bouton(page, 'Fermer le lecteur');
export const modifierLeSon = (page: Page) => bouton(page, 'Modifier le son');
export const erreur = (page: Page) => boite(page).locator('.audio-player-error');

export type EtatMedia = { present: boolean; paused: boolean; ended: boolean; t: number; duree: number; loop: boolean; muted: boolean; volume: number; rate: number; src: string; pitch: boolean | null; pret: number };
/** L'élément <audio> du lecteur (il n'en existe qu'un, dans `.audio-host`). */
export const media = (page: Page): Promise<EtatMedia> => page.evaluate(() => {
  const a = document.querySelector('.audio-host audio') as HTMLAudioElement | null;
  if (!a) return { present: false, paused: true, ended: false, t: 0, duree: 0, loop: false, muted: false, volume: 1, rate: 1, src: '', pitch: null, pret: 0 };
  return { present: true, paused: a.paused, ended: a.ended, t: a.currentTime, duree: a.duration, loop: a.loop, muted: a.muted, volume: a.volume, rate: a.playbackRate, src: a.currentSrc || a.getAttribute('src') || '', pitch: (a as any).preservesPitch ?? null, pret: a.readyState };
});
export const surLeFichier = (page: Page) => page.evaluate(() => document.querySelectorAll('.audio-host audio').length);
/** Attend que le lecteur ait chargé le morceau (durée connue). */
export async function attendreChargement(page: Page, duree?: number) {
  await expect.poll(async () => { const m = await media(page); return Number.isFinite(m.duree) && m.duree > 0 ? m.duree : 0; }, { message: 'le morceau est chargé (durée connue)' }).toBeGreaterThan(0);
  if (duree != null) await expect.poll(async () => Math.round((await media(page)).duree)).toBe(Math.round(duree));
}
export const enLecture = async (page: Page) => { await expect(lecture(page)).toHaveAttribute('aria-label', 'Pause'); await expect.poll(async () => !(await media(page)).paused).toBe(true); };
export const enPause = async (page: Page) => { await expect(lecture(page)).toHaveAttribute('aria-label', 'Lecture'); await expect.poll(async () => (await media(page)).paused).toBe(true); };
/** Position affichée dans l'horloge (« m:ss »), en secondes. */
export async function secondesAffichees(loc: Locator): Promise<number> {
  const m = /^(\d+):(\d\d)$/.exec((await loc.innerText()).trim());
  if (!m) throw new Error(`horloge illisible : « ${await loc.innerText()} »`);
  return Number(m[1]) * 60 + Number(m[2]);
}
/** Un appui SIMPLE sur Espace : deux appuis à moins de 300 ms (SPACE_DOUBLE_MS) comptent pour un double Espace (arrêt), donc on attend (sur l'horloge de la page, pas de pause fixe) que le précédent soit loin. */
export async function espaceSimple(page: Page) {
  await page.waitForFunction(() => performance.now() - ((window as any).__dernierEspace ?? -1e9) > 450);
  await page.keyboard.press('Space');
  await page.evaluate(() => { (window as any).__dernierEspace = performance.now(); });
}
/** Place le lecteur à `t` secondes. Un déplacement demandé juste après le chargement est parfois ramené à 0 par le navigateur (WebKit-Linux, fichier servi sans Range : ENV-AU-01) : on le redemande jusqu'à ce que la position tienne. */
export const placer = (page: Page, t: number) => expect.poll(async () => {
  await page.evaluate((x) => { (document.querySelector('.audio-host audio') as HTMLAudioElement).currentTime = x; }, t);
  return Math.abs((await media(page)).t - t) < 0.7;
}, { message: `le lecteur est placé à ${t} s` }).toBe(true);

/** Ouvre l'appli avec un lecteur dont la liste porte `pistes` (liens), puis ouvre le lecteur par le bouton de la barre. L'espion est posé avant. */
export async function ouvrirLecteurAvecLiens(page: Page, ouvrirAppli: (o?: any) => Promise<Page>, baseURL: string, pistes: PisteLien[] = [{ nom: 'Backing' }], options: { reglages?: Record<string, string>; exercices?: string[]; etat?: unknown; espion?: OptionsEspion; sansAttente?: boolean } = {}) {
  await espionnerSon(page, options.espion);
  await servirLesSons(page);
  await ouvrirAppli({ accueil: 'jamais', etat: options.etat ?? etatFiche(options.exercices ?? ['Gamme']), reglages: { ...listeDeLiens(baseURL, pistes), ...(options.reglages ?? {}) } });
  await ouvrirLecteur(page);
  await expect(boite(page)).toBeVisible();
  if (!options.sansAttente) await attendreChargement(page);
  return page;
}

/** Ouvre l'appli avec un exercice « Backing » (fiche ouverte) auquel on joint le MP3 de 8 s par le trombone, puis un clic sur la puce de fichier l'ouvre dans le lecteur. Pas sur WebKit-Linux (ENV-FI-01). */
export async function ouvrirLecteurAvecFichier(page: Page, ouvrirAppli: (o?: any) => Promise<Page>, nomFichier = 'backing_test.mp3', options: { espion?: OptionsEspion; reglages?: Record<string, string>; titres?: string[] } = {}) {
  await espionnerSon(page, options.espion);
  await ouvrirAppli({ accueil: 'jamais', etat: etatFiche(options.titres ?? ['Backing']), reglages: options.reglages });
  await ouvrirTechnique(page);
  const f = fiche(page, (options.titres ?? ['Backing'])[0]);
  await ajouterFichier(page, f, piste(nomFichier));
  await f.getByRole('button', { name: new RegExp(`^${nomFichier.replace('.', '\\.')}\\b`) }).click();
  await expect(boite(page)).toBeVisible();
  await attendreChargement(page, DUREE_PISTE);
  return f;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// « Modifier le son » (fenêtre `.audio-edit-panel`) et bande d'onde partagée avec l'enregistreur
// ---------------------------------------------------------------------------------------------------------------------------------
export const editeur = (page: Page) => page.locator('.audio-edit-panel');
export const enteteEditeur = (page: Page) => editeur(page).locator('.rec-edit-sub');
export const boutonOnde = (zone: Locator, nom: string | RegExp) => zone.getByRole('button', { name: nom, exact: typeof nom === 'string' });
export const champDebut = (zone: Locator) => zone.getByRole('textbox', { name: /^Début de la sélection/ });
export const champFin = (zone: Locator) => zone.getByRole('textbox', { name: /^Fin de la sélection/ });
export const lectureSelection = (zone: Locator) => zone.locator('.rec-wave-rng');
export const enregistrerSon = (zone: Locator) => zone.locator('button.rec-save');
/** Pose la sélection par les deux champs « Début » / « Fin » (format m:ss.mmm), comme un utilisateur qui tape les temps. */
export async function selectionner(zone: Locator, debut: string, fin: string) {
  await champDebut(zone).fill(debut); await champDebut(zone).press('Enter');
  await champFin(zone).fill(fin); await champFin(zone).press('Enter');
}
/** Ouvre « Modifier le son » depuis le lecteur (fichier joint ouvert) et attend la fin de l'analyse. */
export async function ouvrirEditeur(page: Page) {
  await modifierLeSon(page).click();
  await expect(editeur(page)).toBeVisible();
  await expect(enteteEditeur(page)).toContainText('stéréo');
  return editeur(page);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Enregistreur rapide (`#rec-btn`, fenêtre `.recorder-panel`) et accordeur (`#tuner-btn`, fenêtre `.tuner-panel`)
// ---------------------------------------------------------------------------------------------------------------------------------
export const boutonEnregistreur = (page: Page) => page.locator('#rec-btn');
export const enregistreur = (page: Page) => page.locator('.recorder-panel');
export const declencheur = (zone: Locator) => zone.locator('button.rec-go');
export const tempsPrise = (zone: Locator) => zone.locator('.rec-time');
export const messagePrise = (zone: Locator) => zone.locator('.rec-msg');
export const priseEditable = (zone: Locator) => zone.locator('.rec-take');
export const nomPrise = (zone: Locator) => zone.getByRole('textbox', { name: "Nom de l'enregistrement" }).first();
export const destinationPrise = (zone: Locator) => zone.getByLabel('Ranger dans', { exact: true });
/** v303 : la carte « « Nom » : rangée dans … » affichée dans la fenêtre après « Ranger la prise » (le message en bas de l'écran ne sort que fenêtre fermée). */
export const priseRangee = (zone: Locator) => zone.locator('.rec-done');
/** Déplie une boîte de l'enregistreur (« Micro et métronome », « Retouches fines », « Mes prises »). */
export async function deplier(zone: Locator, boite: '.rec-setup' | '.rec-fine' | '.rec-lib') {
  const d = zone.locator(boite);
  if (!(await d.evaluate((e: HTMLDetailsElement) => e.open))) await d.locator('summary').click();
  await expect(d).toHaveAttribute('open', '');
}
/** Ouvre l'enregistreur par le bouton de la barre du haut. */
export async function ouvrirEnregistreur(page: Page) {
  if (await boutonEnregistreur(page).isVisible()) await boutonEnregistreur(page).click();   // prise en cours ou à ranger : il est revenu dans la barre
  else await parLesOutils(page, 'Enregistreur');
  await expect(enregistreur(page)).toBeVisible();
  return enregistreur(page);
}
/** Lance une prise, la laisse durer `secondes` d'horloge de prise, l'arrête, et attend que la prise soit prête à éditer (forme d'onde décodée). */
export async function priseDe(page: Page, zone: Locator, secondes = 3) {
  if (await priseEditable(zone).isVisible()) await zone.getByRole('button', { name: 'Recommencer' }).click();   // prise finie à l'écran : « Recommencer » ramène à l'écran de départ
  await declencheur(zone).click();
  await expect(declencheur(zone)).toHaveText('Arrêter');
  await expect.poll(async () => { const m = /^(\d\d):(\d\d)$/.exec((await tempsPrise(zone).innerText()).trim()); return m ? Number(m[1]) * 60 + Number(m[2]) : 0; }, { message: `la prise dure au moins ${secondes} s` }).toBeGreaterThanOrEqual(secondes);
  await declencheur(zone).click();
  await expect(priseEditable(zone)).toBeVisible();
  await expect(zone.locator('.rec-wave-load')).toHaveCount(0);
  await expect(boutonOnde(zone, '▶ Réécouter')).toBeVisible();
}
/** La durée de la prise ENTIÈRE lue sous la bande d'onde (« Toute la prise : 0:02.3 » ou « Gardé : 0:01.0 sur 0:02.3 »), en secondes. ⚠ Dans la VM, le faux micro livre MOINS de son que le temps écoulé (le contexte audio met ≈ 1 à 2 s à démarrer : 3 s au minuteur donnent 1,1 à 2,3 s d'onde, mesuré
 *  le 13/12/2026, même avec un son fourni) : on exige une prise non vide et pas plus longue que le minuteur, pas une durée exacte (ENV-AU-01). */
export async function dureeDeLaPrise(zone: Locator): Promise<number> {
  const m = /(\d+):(\d\d\.\d)$/.exec((await lectureSelection(zone).innerText()).trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
}
export const boutonAccordeur = (page: Page) => page.locator('#tuner-btn');
export const accordeur = (page: Page) => page.locator('.tuner-panel');
/** Ouvre l'accordeur : son bouton est toujours dans la barre du haut (v306). */
export async function ouvrirAccordeur(page: Page) {
  await boutonAccordeur(page).click();
  await expect(accordeur(page)).toBeVisible();
}
export const noteAccordeur = (page: Page) => accordeur(page).locator('.tuner-note > span');
export const octaveAccordeur = (page: Page) => accordeur(page).locator('.tuner-octave');
export const mesureAccordeur = (page: Page) => accordeur(page).locator('.tuner-freq');
export const sourceAccordeur = (page: Page) => accordeur(page).locator('.tuner-source');
export const affichageAccordeur = (page: Page) => accordeur(page).locator('.tuner-display');

/** Ce que le lecteur a retenu dans `localStorage` (null si absent). */
export const memoire = (page: Page, cle: string): Promise<string | null> => page.evaluate((k) => localStorage.getItem(k), cle);
export async function listeRetenue(page: Page): Promise<{ index: number; tracks: any[] } | null> {
  const brut = await memoire(page, 'trainhub.audioList.v1');
  return brut ? JSON.parse(brut) : null;
}
/** Le journal du son de l'appli (`trainhub.audioLog.v1`), lignes les plus anciennes d'abord. Écrit avec un léger retard (sauvegarde différée) : toujours dans un `expect.poll`. */
export const journalDuSon = async (page: Page): Promise<string[]> => JSON.parse((await memoire(page, 'trainhub.audioLog.v1')) ?? '[]');
export const lignesDuJournal = async (page: Page, re: RegExp) => (await journalDuSon(page)).filter((l) => re.test(l));

// ---------------------------------------------------------------------------------------------------------------------------------
// Sons de test pour le micro de Chromium / Edge (un WAV joué en boucle à la place du « bip » du faux micro)
// ---------------------------------------------------------------------------------------------------------------------------------
/** WAV mono 16 bits : sinus pur de `hz` Hz, 2 s (Chromium le rejoue en boucle). Écrit dans le dossier temporaire du système (nom fixe, écriture atomique : plusieurs processus de test peuvent l'écrire). */
export function wavSinus(hz: number, amplitude = 0.5): string {
  const sr = 48000, n = sr * 2, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(amplitude * 32767 * Math.sin((2 * Math.PI * hz * i) / sr)), 44 + i * 2);
  const fichier = path.join(os.tmpdir(), `trainhub-e2e-sinus-${hz}hz.wav`);
  if (!fs.existsSync(fichier) || fs.statSync(fichier).size !== b.length) { const tmp = `${fichier}.${process.pid}.tmp`; fs.writeFileSync(tmp, b); fs.renameSync(tmp, fichier); }
  return fichier;
}
/** Options de lancement qui remplacent le micro factice de Chromium / Edge par un sinus de `hz` Hz. Sans effet sur Firefox (son faux micro joue toujours ≈ 1 000 Hz). */
export const lancementAvecSinus = (hz: number) => ({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wavSinus(hz)}`] });
export type { Locator, Page };
