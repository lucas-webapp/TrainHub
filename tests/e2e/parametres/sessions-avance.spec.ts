// MODULE « parametres » — ONGLETS « Sessions » et « Avancé » : durée par défaut, petite fenêtre, pause en arrière-plan, alerte de fin d'exercice (délai, son), chrono libre (départ du décompte,
// pause automatique, autre exercice en pause), écran allumé. Ces réglages sont des RÉGLAGES FINS de l'état synchronisé (`settings.prefs`), sauf le son d'alerte et l'écran allumé (appareil).
// Pour chaque réglage : ses choix, la valeur d'une appli neuve, ce qu'il change vraiment (horloge simulée, espion Web Audio, faux verrou d'écran), et ce qui est enregistré.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import * as P from './aide-parametres';
import * as S from '../session/aide-session';
import * as L from '../libre/aide-libre';
import { surveillerMessages, messagesVus } from '../donnees/aide-donnees';

const GS_BELL = 'trainhub.gsBell.v1';

test.describe('Paramètres › Sessions @parametres', () => {
  test('cartes, choix proposés et valeurs d\'une appli neuve @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page, 'Sessions');
    const duree = P.liste(page, 'Durée par défaut');
    expect(await P.optionsDe(duree)).toEqual(['2 min', '3 min', '5 min', '10 min', '15 min', '20 min', '30 min']);
    await expect(duree).toHaveValue('5');
    await expect(P.ligne(page, 'Durée par défaut').locator('.settings-field-hint')).toHaveText('Exercice jamais minuté');
    const fenetre = P.liste(page, 'Petite fenêtre');
    expect(await P.optionsDe(fenetre)).toEqual(['Au-dessus des autres applications', 'Fenêtre ordinaire']);
    await expect(fenetre).toHaveValue('auto');
    expect(await P.estAllume(P.interrupteur(page, 'Pause en arrière-plan'))).toBe(false);
    const avant = P.liste(page, 'Prévenir avant la fin');
    expect(await P.optionsDe(avant)).toEqual(['5 s', '10 s', '15 s', '30 s']);
    await expect(avant).toHaveValue('10');
    await expect(P.ligne(page, 'Prévenir avant la fin').locator('.settings-field-hint')).toHaveText("Sans effet si l'enchaînement automatique est activé");
    const son = P.ligne(page, 'Son').getByRole('combobox');
    expect(await P.optionsDe(son)).toEqual(['Carillon', 'Bol chantant', 'Marimba', 'Harpe', 'Gouttes', 'Bips nets']);
    await expect(son).toHaveValue('chime');
    await expect(P.ligne(page, 'Son').getByRole('button', { name: 'Écouter ce son' })).toBeVisible();
  });

  test('« Durée par défaut » : chaque choix est enregistré dans les réglages synchronisés et repris au rechargement', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page, 'Sessions');
    for (const minutes of [2, 3, 10, 15, 20, 30, 5]) {
      await P.liste(page, 'Durée par défaut').selectOption(String(minutes));
      await expect.poll(async () => (await P.prefsEnregistrees(page)).defaultMinutes).toBe(minutes);
    }
    await P.liste(page, 'Durée par défaut').selectOption('20');
    await expect.poll(async () => (await P.prefsEnregistrees(page)).defaultMinutes).toBe(20);
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    await P.ouvrirReglages(page, 'Sessions');
    await expect(P.liste(page, 'Durée par défaut')).toHaveValue('20');
  });

  test('« Durée par défaut » : un exercice jamais minuté entre dans une nouvelle session avec cette durée @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: S.etatSession(['Alpha', 'Bravo']) });
    await P.ouvrirReglages(page, 'Sessions');
    await P.liste(page, 'Durée par défaut').selectOption('15');
    await expect.poll(async () => (await P.prefsEnregistrees(page)).defaultMinutes).toBe(15);
    await P.fermerReglages(page);
    await S.ouvrirSessions(page);
    await S.ouvrirChoix(page);
    await S.choisir(page, 'Alpha', 'Bravo');
    await S.termine(page).click();
    await expect(S.dureeEtape(page, 'Alpha')).toHaveValue('15');   // la durée proposée dans l'éditeur, avant même d'enregistrer
    await expect(S.dureeEtape(page, 'Bravo')).toHaveValue('15');
    await expect(S.totalEditeur(page)).toHaveText('Durée totale : 30 min');
  });

  test('« Durée par défaut » : la durée déjà réglée pour un exercice l\'emporte sur le réglage', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: S.etatSession(['Alpha', 'Bravo'], [{ nom: 'Ancienne', exercices: [['Alpha', 7]] }]) });
    await P.ouvrirReglages(page, 'Sessions');
    await P.liste(page, 'Durée par défaut').selectOption('30');
    await P.fermerReglages(page);
    await S.ouvrirSessions(page);
    await S.ouvrirChoix(page);
    await S.choisir(page, 'Alpha', 'Bravo');
    await S.termine(page).click();
    await expect(S.dureeEtape(page, 'Alpha')).toHaveValue('7');    // Alpha garde ses 7 min…
    await expect(S.dureeEtape(page, 'Bravo')).toHaveValue('30');   // …Bravo (jamais minuté) prend la durée par défaut
  });

  test('« Petite fenêtre » et « Pause en arrière-plan » : choix enregistrés dans les réglages synchronisés et repris au rechargement', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page, 'Sessions');
    await P.liste(page, 'Petite fenêtre').selectOption('window');
    await P.interrupteur(page, 'Pause en arrière-plan').click();
    await expect.poll(async () => await P.prefsEnregistrees(page)).toMatchObject({ miniMode: 'window', pauseOnHidden: true });
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    await P.ouvrirReglages(page, 'Sessions');
    await expect(P.liste(page, 'Petite fenêtre')).toHaveValue('window');
    expect(await P.estAllume(P.interrupteur(page, 'Pause en arrière-plan'))).toBe(true);
    await P.liste(page, 'Petite fenêtre').selectOption('auto');
    await P.interrupteur(page, 'Pause en arrière-plan').click();
    await expect.poll(async () => await P.prefsEnregistrees(page)).toMatchObject({ miniMode: 'auto', pauseOnHidden: false });
  });

  const masquer = (page: Page, cache: boolean) => page.evaluate((c) => { Object.defineProperty(document, 'hidden', { get: () => c, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, cache);
  const grille = () => S.etatSession(['Alpha', 'Bravo'], [{ nom: 'Grille', exercices: [['Alpha', 6], ['Bravo', 5]] }]);

  test('« Pause en arrière-plan » éteint (départ) : quand la page passe au second plan, le chrono de la session CONTINUE @critique', async ({ page, ouvrirAppli }) => {
    await S.ouvrirAvecHorloge(page, ouvrirAppli, { etat: grille() });
    await S.ouvrirSessions(page);
    await S.lancerDepuisListe(page, 'Grille');
    await S.avancer(page, S.secondes(10));
    await masquer(page, true);
    await S.avancer(page, S.secondes(20));
    await expect(S.pause(page)).toBeVisible();   // pas passé en « Reprendre »
    await masquer(page, false);
    await S.laisserPasser(page, 1000);
    expect(await S.secondesChrono(page)).toBeLessThanOrEqual(6 * 60 - 30);
  });

  test('« Pause en arrière-plan » allumé : passer au second plan met la session en pause, et le retour NE la relance PAS (reprise à la main) @critique', async ({ page, ouvrirAppli }) => {
    await S.ouvrirAvecHorloge(page, ouvrirAppli, { etat: grille() });
    await P.ouvrirReglages(page, 'Sessions', true);
    await P.interrupteur(page, 'Pause en arrière-plan').click();
    await expect.poll(async () => (await P.prefsEnregistrees(page)).pauseOnHidden).toBe(true);
    await P.fermerReglages(page);
    await S.ouvrirSessions(page);
    await S.lancerDepuisListe(page, 'Grille');
    await S.avancer(page, S.secondes(10));
    await masquer(page, true);
    await expect(S.reprendre(page)).toBeVisible();
    const figee = await S.texteChrono(page);
    await S.avancer(page, S.secondes(30));
    await masquer(page, false);
    await S.laisserPasser(page, 1000);
    await expect(S.reprendre(page)).toBeVisible();
    expect(await S.texteChrono(page)).toBe(figee);
    await S.reprendre(page).click();
    await expect(S.pause(page)).toBeVisible();
  });

  // Délai de l'alerte : avec la cloche allumée (bouton du déroulé), UNE note sonne `délai` secondes avant la fin de l'exercice. Les oscillateurs Web Audio sont comptés.
  for (const delai of [5, 10, 15, 30]) {
    test(`« Prévenir avant la fin » ${delai} s : la cloche sonne ${delai} s avant la fin d'un exercice de 2 min, pas avant @critique`, async ({ page, ouvrirAppli }) => {
      await P.espionnerOscillateurs(page);
      await S.ouvrirAvecHorloge(page, ouvrirAppli, { etat: S.etatSession(['Alpha'], [{ nom: 'Grille', exercices: [['Alpha', 2]] }]), reglages: { [GS_BELL]: '1' } });
      await P.ouvrirReglages(page, 'Sessions', true);
      await P.liste(page, 'Prévenir avant la fin').selectOption(String(delai));
      await expect.poll(async () => (await P.prefsEnregistrees(page)).bellLeadSec).toBe(delai);
      await P.fermerReglages(page);
      await S.ouvrirSessions(page);
      await S.lancerDepuisListe(page, 'Grille');
      await expect(S.cloche(page)).toHaveAttribute('aria-pressed', 'true');
      await expect(S.cloche(page)).toHaveAccessibleName(`Alerte discrète ${delai} s avant la fin de l'exercice : activée`);
      await P.viderOscillateurs(page);
      await S.avancer(page, S.secondes(120 - delai - 3));
      expect(await P.oscillateurs(page)).toHaveLength(0);   // trop tôt
      await S.avancer(page, S.secondes(5));
      await expect.poll(async () => (await P.oscillateurs(page)).length).toBeGreaterThan(0);
      const premiere = (await P.oscillateurs(page)).map((o) => Math.round(o.f));
      expect(premiere).toContain(659);   // la note unique de l'alerte (mi), jouée par le son d'alerte choisi (Carillon : 659 Hz et son octave)
    });
  }

  test('l\'alerte ne sonne qu\'une fois par exercice, et se réarme si on ajoute du temps (+1 min)', async ({ page, ouvrirAppli }) => {
    await P.espionnerOscillateurs(page);
    await S.ouvrirAvecHorloge(page, ouvrirAppli, { etat: S.etatSession(['Alpha'], [{ nom: 'Grille', exercices: [['Alpha', 2]] }]), reglages: { [GS_BELL]: '1' } });
    await S.ouvrirSessions(page);
    await S.lancerDepuisListe(page, 'Grille');
    await P.viderOscillateurs(page);
    await S.avancer(page, S.secondes(112));
    await expect.poll(async () => (await P.oscillateurs(page)).length).toBeGreaterThan(0);
    const une = (await P.oscillateurs(page)).length;
    await S.avancer(page, S.secondes(4));
    expect((await P.oscillateurs(page)).length).toBe(une);   // pas de second coup
    await S.plusUneMin(page).click();
    await S.avancer(page, S.secondes(60));
    await expect.poll(async () => (await P.oscillateurs(page)).length).toBeGreaterThan(une);
  });

  test('sans la cloche, rien ne sonne avant la fin, même avec un délai réglé', async ({ page, ouvrirAppli }) => {
    await P.espionnerOscillateurs(page);
    await S.ouvrirAvecHorloge(page, ouvrirAppli, { etat: S.etatSession(['Alpha'], [{ nom: 'Grille', exercices: [['Alpha', 2]] }]) });
    await S.ouvrirSessions(page);
    await S.lancerDepuisListe(page, 'Grille');
    await expect(S.cloche(page)).toHaveAttribute('aria-pressed', 'false');
    await P.viderOscillateurs(page);
    await S.avancer(page, S.secondes(115));
    expect(await P.oscillateurs(page)).toHaveLength(0);
  });

  // Le son d'alerte : « Écouter ce son » (et le simple choix dans la liste) joue le motif « go » : deux notes, 523,25 Hz puis 783,99 Hz, multipliées par l'octave et les harmoniques de la voix.
  const VOIX: Array<{ cle: string; nom: string; octave: number; harmoniques: number; type: string | null }> = [
    { cle: 'chime', nom: 'Carillon', octave: 1, harmoniques: 2, type: 'sine' },
    { cle: 'bowl', nom: 'Bol chantant', octave: 0.5, harmoniques: 3, type: 'sine' },
    { cle: 'marimba', nom: 'Marimba', octave: 1, harmoniques: 2, type: 'sine' },
    { cle: 'harp', nom: 'Harpe', octave: 1, harmoniques: 3, type: 'triangle' },
    { cle: 'drops', nom: 'Gouttes', octave: 1, harmoniques: 1, type: 'sine' },
    { cle: 'beeps', nom: 'Bips nets', octave: 1, harmoniques: 1, type: 'sine' },
  ];
  for (const v of VOIX) {
    test(`« Son » d'alerte « ${v.nom} » : le choisir le joue, l'enregistre pour l'appareil, et le bouton « Écouter » le rejoue`, async ({ page, ouvrirAppli }) => {
      await P.espionnerOscillateurs(page);
      await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
      await P.ouvrirReglages(page, 'Sessions');
      const liste = P.ligne(page, 'Son').getByRole('combobox');
      if (v.cle === 'chime') await liste.selectOption('bowl');   // le carillon est déjà choisi : on part d'un autre pour que « choisir » joue
      await P.viderOscillateurs(page);
      await liste.selectOption(v.cle);
      await expect(liste).toHaveValue(v.cle);
      expect(await P.memoire(page, P.CLES.sonAlerte)).toBe(v.cle);
      const attendu = v.cle === 'beeps' ? 2 : 2 * v.harmoniques;
      await expect.poll(async () => (await P.oscillateurs(page)).length).toBe(attendu);
      const notes = await P.oscillateurs(page);
      if (v.cle === 'beeps') expect(notes.map((n) => Math.round(n.f))).toEqual([988, 988]);
      else if (v.cle !== 'drops') {   // « Gouttes » glisse : sa fréquence de départ est posée par une rampe, pas lisible ici
        expect(Math.min(...notes.map((n) => n.f))).toBeCloseTo(523.25 * v.octave, 1);
        expect(Math.max(...notes.map((n) => n.f))).toBeGreaterThanOrEqual(783.99 * v.octave - 0.1);
        expect(new Set(notes.map((n) => n.type))).toEqual(new Set([v.type]));
      }
      await P.viderOscillateurs(page);
      await P.ligne(page, 'Son').getByRole('button', { name: 'Écouter ce son' }).click();
      await expect.poll(async () => (await P.oscillateurs(page)).length).toBe(attendu);
    });
  }

  test('le son d\'alerte choisi est gardé après rechargement ; une valeur inconnue en mémoire retombe sur Carillon', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']), reglages: { [P.CLES.sonAlerte]: 'harp' } });
    await P.ouvrirReglages(page, 'Sessions');
    await expect(P.ligne(page, 'Son').getByRole('combobox')).toHaveValue('harp');
    await page.evaluate((c) => localStorage.setItem(c, 'orgue'), P.CLES.sonAlerte);
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    await P.ouvrirReglages(page, 'Sessions');
    await expect(P.ligne(page, 'Son').getByRole('combobox')).toHaveValue('chime');
  });
});

test.describe('Paramètres › Avancé @parametres', () => {
  test('cartes, choix proposés et valeurs d\'une appli neuve @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page, 'Avancé');
    const depart = P.liste(page, 'Départ du décompte');
    expect(await P.optionsDe(depart)).toEqual(['Immédiat', '5 s', '10 s', '15 s', '30 s']);
    await expect(depart).toHaveValue('10');
    await expect(P.ligne(page, 'Départ du décompte').locator('.settings-field-hint')).toHaveText('Attente avant de compter');
    const pause = P.liste(page, 'Pause automatique');
    expect(await P.optionsDe(pause)).toEqual(['5 min', '10 min', '15 min', '30 min', '1 h']);
    await expect(pause).toHaveValue('15');
    await expect(P.ligne(page, 'Pause automatique').locator('.settings-field-hint')).toHaveText('Sans geste ni métronome');
    const autre = P.liste(page, 'Autre exercice en pause');
    expect(await P.optionsDe(autre)).toEqual(['Ne rien faire', 'Me le rappeler', 'Reprendre tout seul']);
    await expect(autre).toHaveValue('remind');
    await expect(P.ligne(page, 'Garder l\'écran allumé').locator('.settings-field-hint')).toHaveText(/En session ou en chrono libre|Non pris en charge par ce navigateur/);
  });

  test('chaque réglage du chrono libre est enregistré dans les réglages synchronisés et repris au rechargement', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']) });
    await P.ouvrirReglages(page, 'Avancé');
    await P.liste(page, 'Départ du décompte').selectOption('0');
    await P.liste(page, 'Pause automatique').selectOption('60');
    await P.liste(page, 'Autre exercice en pause').selectOption('resume');
    await expect.poll(async () => await P.prefsEnregistrees(page)).toMatchObject({ freeStartSec: 0, freeIdleMin: 60, freeChangeInPause: 'resume' });
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    await P.ouvrirReglages(page, 'Avancé');
    await expect(P.liste(page, 'Départ du décompte')).toHaveValue('0');
    await expect(P.liste(page, 'Pause automatique')).toHaveValue('60');
    await expect(P.liste(page, 'Autre exercice en pause')).toHaveValue('resume');
  });

  for (const [valeur, libelle, secondes] of [['0', 'Immédiat', 0], ['5', '5 s', 5], ['15', '15 s', 15], ['30', '30 s', 30]] as const) {
    test(`« Départ du décompte » ${libelle} : le message au lancement, « Départ dans … » et l'instant où le chrono part suivent ce délai @critique`, async ({ page, ouvrirAppli }) => {
      await L.ouvrirLibre(page, ouvrirAppli);
      await P.ouvrirReglages(page, 'Avancé', true);
      await P.liste(page, 'Départ du décompte').selectOption(valeur);
      await expect.poll(async () => (await P.prefsEnregistrees(page)).freeStartSec).toBe(secondes);
      await P.fermerReglages(page);
      await L.lancerLibre(page);
      await S.laisserPasser(page, 100);
      await expect(page.locator('.toast').filter({ hasText: /décompte démarre/ })).toContainText(secondes ? `après ${secondes} s` : 'aussitôt');
      await L.afficher(page, 'Alpha');
      await L.ecouler(page, L.sec(1));
      if (secondes) {
        await L.verifierEtat(page, 'wait');
        await expect(L.barre(page)).toHaveAttribute('title', `Entraînement libre — Départ dans ${secondes} s`);
        await L.ecouler(page, L.sec(secondes - 2));
        await L.verifierEtat(page, 'wait');
        await L.ecouler(page, L.sec(3));
      }
      await L.verifierEtat(page, 'run');
      await L.ecouler(page, L.sec(10));
      expect(await L.secondesChrono(page)).toBeGreaterThanOrEqual(9);
    });
  }

  test('« Pause automatique » 5 min : sans geste, le chrono libre se met en pause à 5 min avec le message qui le dit, pas avant @critique', async ({ page, ouvrirAppli }) => {
    await L.ouvrirLibre(page, ouvrirAppli);
    await P.ouvrirReglages(page, 'Avancé', true);
    await P.liste(page, 'Pause automatique').selectOption('5');
    await expect.poll(async () => (await P.prefsEnregistrees(page)).freeIdleMin).toBe(5);
    await P.fermerReglages(page);
    await surveillerMessages(page);
    await L.demarrerSur(page, 'Alpha');
    await S.avancer(page, L.min(4));
    await L.verifierEtat(page, 'run');
    await S.avancer(page, L.min(1) + L.sec(20));
    await L.verifierEtat(page, 'paused');
    await expect(L.barre(page)).toHaveAttribute('title', 'Entraînement libre — Pause automatique (5 min sans activité)');
    expect(await messagesVus(page)).toContain('Pause automatique : 5 min sans activité.');
  });

  test('« Pause automatique » 1 h : le libellé du message dit « 1 h » et le chrono court plus d\'un quart d\'heure sans pause', async ({ page, ouvrirAppli }) => {
    await L.ouvrirLibre(page, ouvrirAppli);
    await P.ouvrirReglages(page, 'Avancé', true);
    await P.liste(page, 'Pause automatique').selectOption('60');
    await expect.poll(async () => (await P.prefsEnregistrees(page)).freeIdleMin).toBe(60);
    await P.fermerReglages(page);
    await surveillerMessages(page);
    await L.demarrerSur(page, 'Alpha');
    await S.avancer(page, L.min(20));
    await L.verifierEtat(page, 'run');   // à 15 min (valeur de départ) le chrono se serait arrêté
    await S.avancer(page, L.min(41));
    await L.verifierEtat(page, 'paused');
    await expect(L.barre(page)).toHaveAttribute('title', 'Entraînement libre — Pause automatique (1 h sans activité)');
    expect(await messagesVus(page)).toContain('Pause automatique : 1 h sans activité.');
  });

  // « Autre exercice en pause » : le chrono est mis en pause À LA MAIN, puis un autre exercice s'affiche.
  async function pauseEtAutreExercice(page: Page) {
    await L.demarrerSur(page, 'Alpha');
    await L.ecouler(page, L.sec(5));
    await L.boutonPause(page).click();
    await L.verifierEtat(page, 'paused');
    await L.afficher(page, 'Bravo');
    await L.ecouler(page, L.sec(3));   // l'exercice doit rester affiché 1,5 s avant que l'appli réagisse
  }
  const toast = (page: Page, texte: string | RegExp) => page.locator('.toast').filter({ hasText: texte });
  test('« Autre exercice en pause » = Me le rappeler (départ) : un message propose de reprendre, le chrono reste en pause @critique', async ({ page, ouvrirAppli }) => {
    await L.ouvrirLibre(page, ouvrirAppli);
    await pauseEtAutreExercice(page);
    await expect(toast(page, 'Chrono libre en pause : « Bravo » ne compte pas.')).toBeVisible();
    await L.verifierEtat(page, 'paused');
    await toast(page, 'Chrono libre en pause').getByRole('button', { name: 'Reprendre' }).click();
    await L.verifierEtat(page, 'run');
  });
  test('« Autre exercice en pause » = Ne rien faire : aucun message, le chrono reste en pause', async ({ page, ouvrirAppli }) => {
    await L.ouvrirLibre(page, ouvrirAppli);
    await P.ouvrirReglages(page, 'Avancé', true);
    await P.liste(page, 'Autre exercice en pause').selectOption('none');
    await expect.poll(async () => (await P.prefsEnregistrees(page)).freeChangeInPause).toBe('none');
    await P.fermerReglages(page);
    await pauseEtAutreExercice(page);
    await L.ecouler(page, L.sec(5));
    await expect(page.locator('.toast').filter({ hasText: /Chrono libre/ })).toHaveCount(0);
    await L.verifierEtat(page, 'paused');
  });
  test('« Autre exercice en pause » = Reprendre tout seul : le chrono repart sur le nouvel exercice, avec un message qui permet de rester en pause @critique', async ({ page, ouvrirAppli }) => {
    await L.ouvrirLibre(page, ouvrirAppli);
    await P.ouvrirReglages(page, 'Avancé', true);
    await P.liste(page, 'Autre exercice en pause').selectOption('resume');
    await expect.poll(async () => (await P.prefsEnregistrees(page)).freeChangeInPause).toBe('resume');
    await P.fermerReglages(page);
    await pauseEtAutreExercice(page);
    await expect(toast(page, 'Chrono libre repris sur « Bravo ».')).toBeVisible();
    await expect(toast(page, 'Chrono libre repris').getByRole('button', { name: 'Rester en pause' })).toBeVisible();
    await L.ecouler(page, L.sec(DELAI_APRES_REPRISE));
    await L.verifierEtat(page, 'run');
    await expect(L.barre(page)).toHaveAttribute('title', 'Entraînement libre — Bravo');
  });

  test('« Garder l\'écran allumé » : éteint au départ ; allumé, un verrou d\'écran est demandé pendant une session et rendu à la fin @critique', async ({ page, ouvrirAppli }) => {
    await P.fauxVerrouEcran(page, true);
    await S.ouvrirAvecHorloge(page, ouvrirAppli, { etat: S.etatSession(['Alpha'], [{ nom: 'Grille', exercices: [['Alpha', 5]] }]) });
    await P.ouvrirReglages(page, 'Avancé', true);
    const sw = P.interrupteur(page, "Garder l'écran allumé");
    expect(await P.estAllume(sw)).toBe(false);
    await expect(sw).toBeEnabled();
    await expect(P.ligne(page, "Garder l'écran allumé").locator('.settings-field-hint')).toHaveText('En session ou en chrono libre');
    await sw.click();
    expect(await P.estAllume(sw)).toBe(true);
    expect(await P.memoire(page, P.CLES.ecranAllume)).toBe('1');
    await P.fermerReglages(page);
    expect((await P.verrou(page)).demandes).toBe(0);   // rien n'est demandé tant qu'aucune session ne tourne
    await S.ouvrirSessions(page);
    await S.lancerDepuisListe(page, 'Grille');
    await S.avancer(page, S.secondes(6));
    await expect.poll(async () => (await P.verrou(page)).demandes).toBe(1);
    await S.arreter(page).click();   // moins d'une minute de séance : rien à enregistrer, pas de fenêtre de fin
    await page.getByRole('dialog', { name: 'Arrêter la session ?' }).getByRole('button', { name: 'Arrêter la session' }).click();
    await S.avancer(page, S.secondes(6));
    await expect.poll(async () => (await P.verrou(page)).liberations).toBe(1);
  });

  test('« Garder l\'écran allumé » éteint : aucune demande de verrou, même pendant une session', async ({ page, ouvrirAppli }) => {
    await P.fauxVerrouEcran(page, true);
    await S.ouvrirAvecHorloge(page, ouvrirAppli, { etat: S.etatSession(['Alpha'], [{ nom: 'Grille', exercices: [['Alpha', 5]] }]) });
    await S.ouvrirSessions(page);
    await S.lancerDepuisListe(page, 'Grille');
    await S.avancer(page, S.secondes(12));
    expect((await P.verrou(page)).demandes).toBe(0);
  });

  test('« Garder l\'écran allumé » : l\'éteindre pendant une session rend le verrou', async ({ page, ouvrirAppli }) => {
    await P.fauxVerrouEcran(page, true);
    await S.ouvrirAvecHorloge(page, ouvrirAppli, { etat: S.etatSession(['Alpha'], [{ nom: 'Grille', exercices: [['Alpha', 5]] }]), reglages: { [P.CLES.ecranAllume]: '1' } });
    await S.ouvrirSessions(page);
    await S.lancerDepuisListe(page, 'Grille');
    await S.avancer(page, S.secondes(6));
    await expect.poll(async () => (await P.verrou(page)).demandes).toBe(1);
    await P.ouvrirReglages(page, 'Avancé', true);
    await P.interrupteur(page, "Garder l'écran allumé").click();
    await expect.poll(async () => (await P.verrou(page)).liberations).toBe(1);
    expect(await P.memoire(page, P.CLES.ecranAllume)).toBe('0');
  });

  test('« Garder l\'écran allumé » vaut aussi pour le chrono libre', async ({ page, ouvrirAppli }) => {
    await P.fauxVerrouEcran(page, true);
    await L.ouvrirLibre(page, ouvrirAppli, ['Alpha', 'Bravo', 'Charlie'], { reglages: { [P.CLES.ecranAllume]: '1' } });
    await L.demarrerSur(page, 'Alpha');
    await L.ecouler(page, L.sec(6));
    await expect.poll(async () => (await P.verrou(page)).demandes).toBe(1);
  });

  test('sans verrou d\'écran dans le navigateur : l\'interrupteur est grisé, éteint, et l\'explique', async ({ page, ouvrirAppli }) => {
    await P.fauxVerrouEcran(page, false);
    await ouvrirAppli({ etat: P.etatFiche(['Alpha']), reglages: { [P.CLES.ecranAllume]: '1' } });
    await P.ouvrirReglages(page, 'Avancé');
    const sw = P.interrupteur(page, "Garder l'écran allumé");
    await expect(sw).toBeDisabled();
    await expect(sw).toHaveAttribute('title', 'Non pris en charge par ce navigateur');
    expect(await P.estAllume(sw)).toBe(false);   // même si la mémoire dit « oui »
    await expect(P.ligne(page, "Garder l'écran allumé").locator('.settings-field-hint')).toHaveText('Non pris en charge par ce navigateur');
  });
});

const DELAI_APRES_REPRISE = 12;
