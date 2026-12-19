// MODULE « audio » — ACCORDEUR (`#tuner-btn`, bouton « Accordeur » de la barre du haut ; absent de la barre au téléphone). Observé en boîte noire (13/12/2026) : à l'ouverture le micro démarre tout seul et la source est
// annoncée (« Source : Microphone (nom) » ou « Carte son (nom) » d'après le nom du périphérique) ; sans note le cadran dit « — » et « Joue une note » ; avec une note : nom (dièses : A♯), octave en indice, « ±0 cents · 440.0 Hz »,
// l'aiguille (SVG) et la classe `tuner-in-tune` à ±5 cents ; fermer arrête le micro. Le « micro » des tests est un sinus fabriqué dans la page (espion `micro: 'tonalite'`) : même fréquence dans tous les navigateurs, WebKit compris.
// Le vrai micro factice du navigateur : Chromium joue un « bip » trop court pour être reconnu comme une note (le tuner reste au repos, c'est normal) ; Firefox joue un sinus de 1 000 Hz (test dédié). Cas Safari / iPhone réels : à vérifier sur appareil.
import { test, expect } from '../support/fixtures';
import * as A from './aide-audio';

const depart = { accueil: 'jamais' as const, etat: A.etatFiche(['Gamme']) };
const ouvrir = (page: import('@playwright/test').Page) => A.ouvrirAccordeur(page);

test.describe('Audio : accordeur @audio', () => {
  test('ouvrir l\'accordeur : titre, cadran, repos (« — » et « Joue une note »), puis la source du micro est annoncée @critique', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page, { micro: 'tonalite', hz: 440 });
    await ouvrirAppli(depart);
    await expect(A.accordeur(page)).toHaveCount(0);
    await ouvrir(page);
    await expect(A.accordeur(page).locator('.backups-title')).toHaveText('Accordeur');
    await expect(A.accordeur(page).locator('svg')).toBeVisible();
    await expect(A.sourceAccordeur(page)).toHaveText(/^Source : Microphone( \(.+\))?$/);   // (Firefox ne nomme pas un micro fabriqué dans la page)
    expect((await A.appelsMicro(page))).toEqual([{ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }]);   // son brut : on accorde un instrument, pas une conversation
    await A.accordeur(page).getByRole('button', { name: 'Fermer' }).click();
    await expect(A.accordeur(page)).toHaveCount(0);
  });

  test('un la à 440 Hz : « A » « 4 », « ±0 cents · 440.0 Hz », l\'accordeur se met en « juste » @critique', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page, { micro: 'tonalite', hz: 440 });
    await ouvrirAppli(depart);
    await ouvrir(page);
    await expect(A.noteAccordeur(page)).toHaveText('A');
    await expect(A.octaveAccordeur(page)).toHaveText('4');
    await expect(A.mesureAccordeur(page)).toHaveText('±0 cents · 440.0 Hz');
    await expect(A.affichageAccordeur(page)).toHaveClass(/\btuner-in-tune\b/);
    await expect(A.affichageAccordeur(page)).not.toHaveClass(/\btuner-idle\b/);
    await expect(A.accordeur(page).locator('.tuner-gauge-wrap')).toHaveClass(/\btuner-in-tune\b/);
  });

  test('silence : la dernière note reste affichée, estompée, et l\'accordeur revient au repos ; une autre note la remplace @critique', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page, { micro: 'tonalite', hz: 440 });
    await ouvrirAppli(depart);
    await ouvrir(page);
    await expect(A.noteAccordeur(page)).toHaveText('A');
    await A.silence(page);
    await expect(A.affichageAccordeur(page)).toHaveClass(/\btuner-idle\b/);
    await expect(A.affichageAccordeur(page)).not.toHaveClass(/\btuner-in-tune\b/);
    await expect(A.noteAccordeur(page)).toHaveText('A');   // la dernière note reste, estompée
    await A.jouerNote(page, 329.63);   // mi
    await expect(A.noteAccordeur(page)).toHaveText('E');
    await expect(A.octaveAccordeur(page)).toHaveText('4');
    await expect(A.affichageAccordeur(page)).toHaveClass(/\btuner-in-tune\b/);
  });

  // AU-03 (corrigé en v291) : le texte « ±0 cents · 440.0 Hz » n'était réécrit que lorsque le nombre de cents ENTIER changeait : d'une note juste à une autre note juste, nom et octave changeaient mais la fréquence restait celle d'avant.
  test('d\'une note juste à une autre note juste, la fréquence affichée suit la note (un la 440 puis un la 880, puis un mi)', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page, { micro: 'tonalite', hz: 440 });
    await ouvrirAppli(depart);
    await ouvrir(page);
    await expect(A.mesureAccordeur(page)).toHaveText('±0 cents · 440.0 Hz');
    await A.jouerNote(page, 880);
    await expect(A.noteAccordeur(page)).toHaveText('A');
    await expect(A.octaveAccordeur(page)).toHaveText('5');
    await expect(A.mesureAccordeur(page)).toHaveText(/^±0 cents · 88[01]\.\d Hz$/);   // la fréquence est estimée : 880,2 Hz mesurés
    await A.silence(page);   // (comme dans le test « silence » : le détecteur de WebKit ne passe pas de 880 Hz à 330 Hz sans silence entre les deux)
    await A.jouerNote(page, 329.63);   // mi
    await expect(A.noteAccordeur(page)).toHaveText('E');
    await expect(A.mesureAccordeur(page)).toHaveText(/^±0 cents · 329\.[5-7] Hz$/);
  });

  test('un son trop haut ou trop bas : l\'écart en cents est signé, le côté « ♯ » ou « ♭ » s\'allume, et on n\'est plus « juste »', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page, { micro: 'tonalite', hz: 450 });   // la + 39 cents
    await ouvrirAppli(depart);
    await ouvrir(page);
    await expect(A.noteAccordeur(page)).toHaveText('A');
    await expect(A.mesureAccordeur(page)).toHaveText(/^\+(3[89]|40) cents · 450\.\d Hz$/);
    await expect(A.affichageAccordeur(page)).not.toHaveClass(/\btuner-in-tune\b/);
    await expect(A.accordeur(page).locator('.tuner-side-on')).toHaveCount(1);
    await A.jouerNote(page, 430);   // la − 40 cents
    await expect(A.mesureAccordeur(page)).toHaveText(/^−(39|40|41) cents · 430\.\d Hz$/);
    await expect(A.noteAccordeur(page)).toHaveText('A');
    await expect(A.affichageAccordeur(page)).not.toHaveClass(/\btuner-in-tune\b/);
    await A.jouerNote(page, 441);   // + 4 cents : toujours « juste » (zone verte de ±5 cents)
    await expect(A.mesureAccordeur(page)).toHaveText(/^\+4 cents · 441\.\d Hz$/);
    await expect(A.affichageAccordeur(page)).toHaveClass(/\btuner-in-tune\b/);
  });

  test('les cordes d\'une basse : mi grave (41 Hz), la, ré, sol et le si grave d\'une 5 cordes (31 Hz) sont reconnus avec leur octave @critique', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page, { micro: 'tonalite', hz: 41.2 });
    await ouvrirAppli(depart);
    await ouvrir(page);
    const cordes: Array<[number, string, string]> = [[41.2, 'E', '1'], [55, 'A', '1'], [73.42, 'D', '2'], [98, 'G', '2'], [30.87, 'B', '0']];
    for (const [hz, note, octave] of cordes) {
      await A.jouerNote(page, hz);
      await expect(A.noteAccordeur(page), `${hz} Hz`).toHaveText(note);
      await expect(A.octaveAccordeur(page), `${hz} Hz`).toHaveText(octave);
    }
  });

  test('un dièse s\'écrit avec « ♯ » ou « # » (la dièse) et la guitare aiguë (mi 4, 330 Hz) est reconnue', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page, { micro: 'tonalite', hz: 466.16 });   // la dièse 4
    await ouvrirAppli(depart);
    await ouvrir(page);
    await expect(A.noteAccordeur(page)).toHaveText(/^A[♯#]$/);
    await expect(A.octaveAccordeur(page)).toHaveText('4');
    await A.jouerNote(page, 1318.5);   // mi 6 : tout en haut de la plage utile (jusqu'à ≈ 1 400 Hz)
    await expect(A.noteAccordeur(page)).toHaveText('E');
    await expect(A.octaveAccordeur(page)).toHaveText('6');
  });

  test('la source : un nom de périphérique « USB / interface / carte… » est annoncé « Carte son (…) », un micro ordinaire « Microphone (…) »', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page, { micro: 'tonalite', hz: 440, libelle: 'Focusrite USB Audio' });
    await ouvrirAppli(depart);
    await ouvrir(page);
    await expect(A.sourceAccordeur(page)).toHaveText('Source : Carte son (Focusrite USB Audio)');
  });

  test('fermer l\'accordeur coupe le micro (toutes les pistes s\'arrêtent) ; le rouvrir relance une écoute neuve @critique', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page, { micro: 'tonalite', hz: 440 });
    await ouvrirAppli(depart);
    await ouvrir(page);
    await expect(A.noteAccordeur(page)).toHaveText('A');
    expect(await A.pistesMicroActives(page)).toBe(1);
    await A.accordeur(page).getByRole('button', { name: 'Fermer' }).click();
    await expect(A.accordeur(page)).toHaveCount(0);
    await expect.poll(() => A.pistesMicroActives(page), { message: 'le micro est libéré à la fermeture' }).toBe(0);
    await ouvrir(page);
    await expect(A.noteAccordeur(page)).toHaveText('A');
    await expect(A.mesureAccordeur(page)).toHaveText('±0 cents · 440.0 Hz');
    expect((await A.appelsMicro(page))).toHaveLength(2);
    expect(await A.pistesMicroActives(page)).toBe(1);
    await page.keyboard.press('Escape');
    await expect(A.accordeur(page)).toHaveCount(0);
    await expect.poll(() => A.pistesMicroActives(page)).toBe(0);
  });

  test('micro refusé, absent ou occupé : la source dit « Accès au micro/à la carte son refusé ou indisponible (<erreur>) » et l\'accordeur reste utilisable à vide @critique', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page, { micro: 'refuse' });
    await ouvrirAppli(depart);
    await ouvrir(page);
    await expect(A.sourceAccordeur(page)).toHaveText('Accès au micro/à la carte son refusé ou indisponible (NotAllowedError).');
    await expect(A.noteAccordeur(page)).toHaveText('—');
    await expect(A.mesureAccordeur(page)).toHaveText('Joue une note');
    await expect(A.affichageAccordeur(page)).toHaveClass(/\btuner-idle\b/);
    expect(await A.pistesMicroActives(page)).toBe(0);
    await A.accordeur(page).getByRole('button', { name: 'Fermer' }).click();
    await expect(A.accordeur(page)).toHaveCount(0);
    // Autre erreur : on rouvre, l'appli redemande l'accès, et nomme la nouvelle erreur.
    await page.evaluate(() => { (window as any).__esp.micro = 'introuvable'; });
    await ouvrir(page);
    await expect(A.sourceAccordeur(page)).toHaveText('Accès au micro/à la carte son refusé ou indisponible (NotFoundError).');
  });

  test('sans `navigator.mediaDevices` (navigateur sans micro, page en http non sécurisé) : l\'accordeur s\'ouvre quand même et annonce l\'erreur au lieu de ne rien faire', async ({ page, ouvrirAppli }) => {
    // AU-04 (mineur) : `openTunerPanel` appelle `navigator.mediaDevices.getUserMedia` sans vérifier qu'il existe : le bouton « Accordeur » ne fait RIEN (erreur « Cannot read properties of undefined (reading 'getUserMedia') » dans la console,
    // aucune fenêtre, aucun message), alors que l'enregistreur, lui, répond « Cet appareil ou ce navigateur ne permet pas d'enregistrer le son. ».
    await A.espionnerSon(page, { micro: 'absent' });
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrirAppli(depart);
    await ouvrir(page);
    await expect(A.sourceAccordeur(page)).toContainText(/indisponible|refusé/);
    await A.accordeur(page).getByRole('button', { name: 'Fermer' }).click();
    await expect(A.accordeur(page)).toHaveCount(0);
    expect(erreurs).toEqual([]);
  });

  test('au téléphone : le bouton « Accordeur » n\'est pas dans la barre du haut, il est dans le menu « Outils de musique » ; la fenêtre tient dans l\'écran @mobile', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page, { micro: 'tonalite', hz: 440 });
    await ouvrirAppli(depart);
    await expect(A.boutonAccordeur(page)).toBeHidden();
    await ouvrir(page);
    const r = (await A.accordeur(page).boundingBox())!;
    const vue = page.viewportSize()!;
    expect(r.x).toBeGreaterThanOrEqual(0);
    expect(r.x + r.width).toBeLessThanOrEqual(vue.width);
    expect(r.y + r.height).toBeLessThanOrEqual(vue.height);
    await expect(A.noteAccordeur(page)).toHaveText('A');
    await expect(A.mesureAccordeur(page)).toHaveText('±0 cents · 440.0 Hz');
    await A.accordeur(page).getByRole('button', { name: 'Fermer' }).click();
    await expect(A.accordeur(page)).toHaveCount(0);
    await expect.poll(() => A.pistesMicroActives(page)).toBe(0);
  });

  test('le vrai micro factice du navigateur : l\'accordeur démarre et annonce « Source : Microphone (…) » (Chromium / Edge : bip trop court pour être une note ; Firefox : sinus de 1 000 Hz) @micro ', async ({ page, ouvrirAppli, browserName }) => {
    await A.espionnerSon(page);
    await ouvrirAppli(depart);
    await ouvrir(page);
    await expect(A.sourceAccordeur(page)).toHaveText(/^Source : Microphone \(.+\)$/);
    expect(await A.pistesMicroActives(page)).toBeGreaterThan(0);
    if (browserName === 'firefox') {
      // Le faux micro de Firefox joue un sinus de ≈ 1 000 Hz : si 5 (987,8 Hz) + ≈ 21 cents.
      await expect(A.noteAccordeur(page)).toHaveText('B');
      await expect(A.octaveAccordeur(page)).toHaveText('5');
      await expect(A.mesureAccordeur(page)).toHaveText(/^\+(1[89]|2\d) cents · 100\d\.\d Hz$/);
    }
    await A.accordeur(page).getByRole('button', { name: 'Fermer' }).click();
    await expect.poll(() => A.pistesMicroActives(page)).toBe(0);
  });
});
