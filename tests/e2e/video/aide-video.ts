// MODULE « video » — AIDES communes aux fichiers *.spec.ts du dossier (pas un test : le nom ne finit pas par .spec.ts).
// Vocabulaire de l'appli, observé en boîte noire (sondes Playwright, 13/12/2026) :
//   LIEN YOUTUBE : un lien d'exercice dont l'adresse est youtube.com/watch?v=…, youtu.be/…, /embed/, /shorts/, /live/, /v/ (identifiant d'au moins 6 caractères) ; `?t=` ou `?start=` donne le départ (secondes, « 1m30s »).
//   FICHE (exercice déplié) : onglet « Vidéos n » (`.media-tab[data-tab=videos]`), puces des liens, bouton « ▸/▾ Lecteurs YouTube — afficher/masquer », puis une CARTE par lien (`.gs-yt-card.gs-yt-small`).
//   SESSION GUIDÉE (déroulé) : bouton « ▾ Vidéos YouTube (n) — masquer/afficher » (réglage de l'appareil, `trainhub.ytShown.v1`), une carte `.gs-yt-card` par lien, avec un ✕ « Fermer la vidéo » (la vidéo disparaît de CETTE session,
//   un bouton « ▶ Réafficher « nom » » la ramène) ; « Barres de réglage » : Temps / Volume / Vitesse (`.gs-yt-seek|vol|rate`) à côté de la vidéo (sous elle sur écran étroit).
//   CARTE : titre (`.gs-yt-title`), « Barres temps et volume » (`.gs-yt-bars-btn`), « Plein écran » / « Réduire » (`.gs-yt-full-btn`), l'iframe du lecteur, la couche `.gs-yt-dbl` (double-clic = plein écran, simple clic = pause), message d'erreur `.gs-yt-msg`.
//   MÉMOIRE : `trainhub.ytBars.v1` (barres), `trainhub.ytShown.v1` (lecteurs affichés), `trainhub.ytStartVolume.v1` (volume de départ, Paramètres › Vidéos), `trainhub.videoLog.v1` (journal des vidéos, 80 lignes).
// Le vrai YouTube est inaccessible : l'API est un FAUX (ci-dessous) dont le lecteur est un iframe d'une autre origine (tests/playwright/yt_mock/embed.html, suivi par git, servi par le serveur de test sur le port +1) ; la page
// tient un registre `window.__yt` (appels reçus, temps / volume / vitesse simulés) que les tests lisent et pilotent. On vérifie ce que l'appli COMMANDE au lecteur et ce qu'elle affiche, jamais l'image ni le son.
import type { Locator, Page } from '@playwright/test';
import { expect } from '../support/fixtures';
import { etatFiche, exo, fiche, ouvrirTechnique, ouvrirChapitre, onglet, ouvrirOnglet, ajouterLien } from '../fiche/aide-fiche';
import type { ExoFiche } from '../fiche/aide-fiche';
import { etatSession, boutonSession, ouvrirSessions, lancerDepuisListe, chrono, ouvrirAvecHorloge } from '../session/aide-session';
import { auTelephone, lireEtat, idExerciceDepart } from '../bibliotheque/aide-bibliotheque';

export { etatFiche, exo, fiche, ouvrirTechnique, ouvrirChapitre, onglet, ouvrirOnglet, ajouterLien, etatSession, boutonSession, ouvrirSessions, lancerDepuisListe, chrono, ouvrirAvecHorloge, auTelephone, lireEtat, idExerciceDepart };
export type { ExoFiche };

// ---------------------------------------------------------------------------------------------------------------------------------
// Adresses
// ---------------------------------------------------------------------------------------------------------------------------------
export const ID = 'abcdefghijk';
export const WATCH = (id = ID, suite = '') => `https://www.youtube.com/watch?v=${id}${suite}`;
export type LienYT = { id?: string; label?: string; url: string };

/** Les liens d'un exercice : `{ id, label, url }` (identifiants `l0`, `l1`…). */
export const liens = (...ls: Array<LienYT | string>) => liensDe('l', ...ls);
/** Idem, avec un préfixe d'identifiant propre à l'exercice (deux exercices d'une même session ne doivent pas partager d'identifiant de lien : la case à cocher de l'écran des liens est retenue par identifiant). */
export const liensDe = (prefixe: string, ...ls: Array<LienYT | string>) => ls.map((l, i) => {
  const x: LienYT = typeof l === 'string' ? { url: l } : l;
  return { id: x.id ?? `${prefixe}${i}`, label: x.label ?? 'YouTube', url: x.url };
});

// ---------------------------------------------------------------------------------------------------------------------------------
// FAUX API YOUTUBE (remplace celui de la fixture commune : la dernière route déclarée l'emporte)
// ---------------------------------------------------------------------------------------------------------------------------------
/** Réglages du faux lecteur, lus à la création de chaque lecteur : `duree` (s), `erreurs` (identifiants de vidéos qui répondent « erreur »), `sansPret` (identifiants qui n'envoient jamais `onReady`),
 *  `vitesses` (vitesses acceptées : YouTube arrondit à la plus proche), `volume` / `muet` / `vitesse` de départ, `avance` (le temps avance tout seul pendant la lecture). */
export type ReglagesFaux = { duree?: number; erreurs?: string[]; sansPret?: string[]; vitesses?: number[]; volume?: number; muet?: boolean; vitesse?: number; avance?: boolean; quirk?: boolean; sansApi?: boolean; sansYT?: boolean };

function apiFausse(origineLecteur: string, reglages: ReglagesFaux): string {
  return `(function () {
  var S = window.__yt = window.__yt || {};
  S.cfg = Object.assign({ duree: 200, erreurs: [], sansPret: [], vitesses: [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2], volume: 100, muet: false, vitesse: 1, avance: false, quirk: true }, ${JSON.stringify(reglages)}, S.cfg || {});
  S.players = S.players || {}; S.created = S.created || []; S.calls = S.calls || []; S.destroyed = S.destroyed || [];
  function log(id, name, arg) { S.calls.push({ id: id, name: name, arg: arg }); }
  function Player(target, opts) {
    var self = this, id = opts.videoId, f = document.createElement('iframe'), cfg = S.cfg;
    var st = { id: id, vars: opts.playerVars || {}, time: (opts.playerVars && opts.playerVars.start) || 0, since: 0, duration: cfg.duree, volume: cfg.volume, muted: cfg.muet, rate: cfg.vitesse, state: -1, hist: [], ready: false, h: opts.events || {} };
    S.players[id] = st; S.created.push(id); self._st = st;
    f.src = '${origineLecteur}embed.html?id=' + id + (cfg.quirk ? '&quirk=1' : '');
    f.setAttribute('allowfullscreen', ''); f.setAttribute('allow', 'autoplay; fullscreen');
    target.parentNode.replaceChild(f, target);
    self._f = f;
    function now() { return st.state === 1 && cfg.avance ? Math.min(st.duration, st.time + (Date.now() - st.since) / 1000 * st.rate) : st.time; }
    st.now = now;
    function setState(s) { if (cfg.avance) { st.time = now(); st.since = Date.now(); } st.state = s; st.hist.push(s); if (st.h.onStateChange) st.h.onStateChange({ data: s, target: self }); }
    st.setState = setState;
    window.addEventListener('message', function (e) {
      var m = e.data; if (!m || !m.ytmock || m.id !== id) return;
      if (m.event === 'ready') {
        if (cfg.erreurs.indexOf(id) >= 0) { if (st.h.onError) st.h.onError({ data: 150, target: self }); return; }
        if (cfg.sansPret.indexOf(id) >= 0) return;
        st.ready = true; if (st.h.onReady) st.h.onReady({ target: self });
      }
      if (m.event === 'state') setState(m.data);
    });
  }
  Player.prototype = {
    getIframe: function () { return this._f; },
    playVideo: function () { log(this._st.id, 'play'); this._f.contentWindow.postMessage({ ytcmd: 'playVideo' }, '*'); },
    pauseVideo: function () { log(this._st.id, 'pause'); this._f.contentWindow.postMessage({ ytcmd: 'pauseVideo' }, '*'); },
    getPlayerState: function () { return this._st.state; },
    getVideoData: function () { var s = this._st; return { video_id: s.pub ? 'PUB_' + s.id : s.id }; }, // s.pub (via S.regler) = une publicité passe à la place de la vidéo
    getCurrentTime: function () { return this._st.now(); },
    getDuration: function () { return this._st.ready ? this._st.duration : 0; },
    getVolume: function () { return this._st.volume; },
    setVolume: function (v) { log(this._st.id, 'setVolume', v); this._st.volume = v; },
    isMuted: function () { return this._st.muted; },
    unMute: function () { log(this._st.id, 'unMute'); this._st.muted = false; },
    mute: function () { this._st.muted = true; },
    getPlaybackRate: function () { return this._st.rate; },
    setPlaybackRate: function (r) {
      log(this._st.id, 'setRate', r);
      var ok = S.cfg.vitesses, best = ok[0]; ok.forEach(function (x) { if (Math.abs(x - r) < Math.abs(best - r)) best = x; });
      this._st.time = this._st.now(); this._st.since = Date.now(); this._st.rate = best;
    },
    getAvailablePlaybackRates: function () { return S.cfg.vitesses; },
    seekTo: function (t, allow) { log(this._st.id, 'seek', t); this._st.time = Math.max(0, Math.min(this._st.duration, t)); this._st.since = Date.now(); },
    destroy: function () { S.destroyed.push(this._st.id); }
  };
  S.regler = function (id, patch) { var p = S.players[id]; Object.keys(patch).forEach(function (k) { if (k === 'time') { p.time = patch[k]; p.since = Date.now(); } else p[k] = patch[k]; }); };
  S.etat = function (id, s) { S.players[id].setState(s); };
  window.YT = { Player: Player, PlayerState: { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 } };
  if (window.onYouTubeIframeAPIReady) window.onYouTubeIframeAPIReady();
})();`;
}

/** Installe le faux API YouTube dans le contexte (à appeler AVANT d'ouvrir l'appli). `sansApi` : la requête vers YouTube est refusée (hors ligne). */
export async function fauxYouTube(page: Page, baseURL: string, reglages: ReglagesFaux = {}) {
  const u = new URL(baseURL);
  const origine = `http://${u.hostname}:${Number(u.port) + 1}/tests/playwright/yt_mock/`;
  await page.context().route('https://www.youtube.com/iframe_api', (route) => {
    if (reglages.sansApi) return route.abort('internetdisconnected');
    if (reglages.sansYT) return route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* script chargé, mais sans objet YT */' });
    return route.fulfill({ status: 200, contentType: 'application/javascript', body: apiFausse(origine, reglages) });
  });
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Lecture du faux lecteur
// ---------------------------------------------------------------------------------------------------------------------------------
export type Appel = { id: string; name: string; arg?: unknown };
export const appels = (page: Page, id?: string): Promise<Appel[]> => page.evaluate((i) => ((window as any).__yt?.calls || []).filter((c: any) => !i || c.id === i), id);
export const nombreAppels = async (page: Page, nom: string, id?: string) => (await appels(page, id)).filter((a) => a.name === nom).length;
export const dernierAppel = async (page: Page, nom: string, id?: string) => (await appels(page, id)).filter((a) => a.name === nom).pop();
/** L'état du faux lecteur d'une vidéo : temps, volume, vitesse, état (−1, 0, 1, 2…), prêt. */
export const joueur = (page: Page, id = ID) => page.evaluate((i) => { const p = (window as any).__yt?.players?.[i]; return p ? { time: p.now(), duration: p.duration, volume: p.volume, muted: p.muted, rate: p.rate, state: p.state, ready: p.ready, vars: p.vars, hist: p.hist.slice() } : null; }, id);
export const reglerJoueur = (page: Page, id: string, patch: Record<string, unknown>) => page.evaluate(([i, p]) => (window as any).__yt.regler(i, p), [id, patch] as const);
export const forcerEtat = (page: Page, id: string, etat: number) => page.evaluate(([i, s]) => (window as any).__yt.etat(i, s), [id, etat] as const);
/** Les états successifs annoncés par le lecteur (−1 pas démarrée, 0 terminée, 1 lecture, 2 pause…) : on enregistre l'histoire plutôt que de guetter un état passager. */
export const historique = async (page: Page, id = ID): Promise<number[]> => (await joueur(page, id))?.hist ?? [];
export const crees = (page: Page): Promise<string[]> => page.evaluate(() => (window as any).__yt?.created || []);
export const detruits = (page: Page): Promise<string[]> => page.evaluate(() => (window as any).__yt?.destroyed || []);
export const mettreAJourFaux = (page: Page, patch: ReglagesFaux) => page.evaluate((p) => { const y = (window as any).__yt; y.cfg = { ...y.cfg, ...p }; }, patch);

/** Le journal des vidéos tel qu'enregistré (écrit avec ≈ 0,8 s de retard). */
export async function journalVideos(page: Page): Promise<string[]> {
  return page.evaluate(() => { try { return JSON.parse(localStorage.getItem('trainhub.videoLog.v1') || '[]'); } catch { return []; } });
}
/** Attend qu'une ligne du journal des vidéos corresponde, puis renvoie tout le journal. */
export async function attendreJournal(page: Page, motif: RegExp): Promise<string[]> {
  await expect.poll(async () => (await journalVideos(page)).some((l) => motif.test(l)), { message: `journal des vidéos : ${motif}` }).toBe(true);
  return journalVideos(page);
}
export const reglage = (page: Page, cle: string) => page.evaluate((k) => localStorage.getItem(k), cle);

// ---------------------------------------------------------------------------------------------------------------------------------
// Éléments
// ---------------------------------------------------------------------------------------------------------------------------------
export const cartes = (page: Page) => page.locator('.gs-yt-card');
export const carte = (page: Page, n = 0) => cartes(page).nth(n);
export const titreCarte = (c: Locator) => c.locator('.gs-yt-title');
export const boutonPleinEcran = (c: Locator) => c.locator('.gs-yt-full-btn');
export const boutonFermer = (c: Locator) => c.getByRole('button', { name: 'Fermer la vidéo' });
export const boutonBarres = (c: Locator) => c.getByRole('button', { name: 'Barres temps et volume' });
export const coucheDouble = (c: Locator) => c.locator('.gs-yt-dbl');
export const message = (c: Locator) => c.locator('.gs-yt-msg');
export const barreTemps = (c: Locator) => c.locator('input.gs-yt-seek');
export const barreVolume = (c: Locator) => c.locator('input.gs-yt-vol');
export const barreVitesse = (c: Locator) => c.locator('input.gs-yt-rate');
export const valeurTemps = (c: Locator) => c.locator('.gs-yt-side-seek .gs-yt-side-value');
export const valeurVolume = (c: Locator) => c.locator('.gs-yt-side-vol .gs-yt-side-value');
export const valeurVitesse = (c: Locator) => c.locator('.gs-yt-side-rate .gs-yt-side-value');
/** Le cadre du faux lecteur (autre origine) de la carte. */
export const cadre = (c: Locator) => c.frameLocator('iframe');
export const etatDansCadre = async (c: Locator) => (await cadre(c).locator('#st').innerText()).trim();
/** Attend que la carte ait son lecteur « prêt » (barres actives). */
export async function lecteurPret(page: Page, id = ID) {
  await expect.poll(async () => (await joueur(page, id))?.ready, { message: `lecteur ${id} prêt` }).toBe(true);
}
export const basculeSession = (page: Page) => page.locator('button.gs-yt-toggle').filter({ hasText: /Vidéos YouTube/ });
export const reafficher = (page: Page, nom?: string) => page.getByRole('button', { name: nom ? `▶ Réafficher « ${nom} »` : /^▶ Réafficher/ });
export const elementPleinEcran = (page: Page) => page.evaluate(() => document.fullscreenElement?.tagName ?? null);

// ---------------------------------------------------------------------------------------------------------------------------------
// Scénarios
// ---------------------------------------------------------------------------------------------------------------------------------
/** Un exercice « Gamme » dont la fiche porte ces liens (état de départ pour la fiche). */
export const etatAvecVideos = (...ls: Array<LienYT | string>) => etatFiche([{ titre: 'Gamme', extra: { links: liens(...ls) } }]);
/** Ouvre l'appli sur la fiche « Gamme » et son onglet « Vidéos », lecteurs affichés. */
export async function ouvrirFicheVideo(page: Page, ouvrirAppli: (o?: any) => Promise<Page>, baseURL: string, ls: Array<LienYT | string> = [WATCH()], faux: ReglagesFaux = {}, reglages: Record<string, string> = {}) {
  await fauxYouTube(page, baseURL, faux);
  await ouvrirAppli({ etat: etatAvecVideos(...ls), reglages });
  await ouvrirTechnique(page);
  const f = fiche(page, 'Gamme');
  await ouvrirOnglet(f, 'Vidéos');
  return f;
}
/** Une session « Séance » faite des exercices donnés (chacun avec ses liens), puis lancée : le déroulé s'ouvre sur le premier. */
export function etatDeroule(exos: Array<{ titre: string; liens?: Array<LienYT | string> }>) {
  const e = etatSession(exos.map((x) => ({ titre: x.titre, extra: x.liens ? { links: liensDe(`${x.titre}-`, ...x.liens) } : {} })), [{ nom: 'Séance', exercices: exos.map((x) => x.titre) }]);
  return e;
}
export async function lancerSeance(page: Page, ouvrirAppli: (o?: any) => Promise<Page>, baseURL: string, exos: Array<{ titre: string; liens?: Array<LienYT | string> }>, faux: ReglagesFaux = {}, reglages: Record<string, string> = {}) {
  await fauxYouTube(page, baseURL, faux);
  await ouvrirAppli({ etat: etatDeroule(exos), reglages, accueil: 'jamais' });
  await boutonSession(page).click();
  await lancerDepuisListe(page, 'Séance');
}

/** Ouvre Paramètres › Vidéos (le panneau est plein écran au téléphone). */
export async function ouvrirReglagesVideos(page: Page) {
  await page.getByRole('button', { name: 'Paramètres' }).click();
  await page.locator('.settings-tab').filter({ hasText: /^Vidéos$/ }).click();
  await expect(page.locator('.settings-action').filter({ hasText: 'Journal des vidéos' })).toBeVisible();
}
export const interrupteurBarres = (page: Page) => page.getByRole('switch').first();
