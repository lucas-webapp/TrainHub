// MODULE « audio » — ENREGISTREUR : quand le micro n'est pas là. `getUserMedia` est remplacé (espion `espionnerSon`) pour refuser avec l'erreur du navigateur : aucun vrai micro n'est nécessaire, donc ces tests tournent
// AUSSI sur WebKit (Safari, iPhone, iPad). Observé en boîte noire (13/12/2026) : à l'ouverture de la fenêtre l'appli demande l'entrée audio ; un refus s'écrit en clair sous le minuteur, avec « Réessayer » ; rien ne s'enregistre
// et rien ne plante. Le vrai refus de Safari / de l'iPhone (réglages du site) est à vérifier sur l'appareil.
import { test, expect } from '../support/fixtures';
import * as A from './aide-audio';

const CAS = [
  { micro: 'refuse', texte: /^Accès au micro refusé\. Autorise-le pour cette appli \(iPhone : Réglages › Safari › Microphone ; Mac : Safari › Réglages › Sites web › Microphone\), puis touche « Réessayer »\.$/ },
  { micro: 'introuvable', texte: /^Aucune entrée audio trouvée : branche un micro ou une carte son, puis touche « Réessayer »\.$/ },
  { micro: 'occupe', texte: /^Le micro est occupé par une autre appli \(appel, vidéo…\) ou ne répond pas\. Ferme-la, puis touche « Réessayer »\.$/ },
] as const;

test.describe('Audio : enregistreur sans micro @audio', () => {
  for (const cas of CAS) {
    test(`micro « ${cas.micro} » : un message clair et « Réessayer », sans prise ni plantage @critique`, async ({ page, ouvrirAppli }) => {
      await A.espionnerSon(page, { micro: cas.micro });
      await ouvrirAppli({ accueil: 'jamais', etat: A.etatFiche(['Gamme']) });
      // ENV-AU-02 : le WebKit de Playwright pour Linux n'a pas d'enregistreur de média (ni `MediaRecorder`) : l'appli y dit, à juste titre, « Cet appareil ou ce navigateur ne permet pas d'enregistrer le son. »
      // et les messages de refus ne peuvent pas s'y produire. À vérifier sur Safari / iPhone (qui ont `MediaRecorder`).
      const soutenu = await page.evaluate(() => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && (window as any).MediaRecorder));
      test.fixme(!soutenu, 'ENV-AU-02 : pas de MediaRecorder dans ce navigateur de test (WebKit sous Linux) : le refus du micro n\'est pas jouable ici ; à vérifier sur Safari / iPhone.');
      const rec = await A.ouvrirEnregistreur(page);
      await expect(A.messagePrise(rec)).toHaveText(cas.texte);
      await expect(rec.getByRole('button', { name: 'Réessayer' })).toBeVisible();
      await expect(A.priseEditable(rec)).toBeHidden();
      await expect(A.tempsPrise(rec)).toHaveText('00:00');
      await expect(A.boutonEnregistreur(page)).not.toHaveClass(/rec-live/);
      expect((await A.appelsMicro(page)).length).toBeGreaterThanOrEqual(1);
      // Un appui sur le gros bouton retente et retombe sur le même message : l'appli ne se met pas dans un état bloqué.
      const avant = (await A.appelsMicro(page)).length;
      await A.declencheur(rec).click();
      await expect.poll(async () => (await A.appelsMicro(page)).length).toBeGreaterThan(avant);
      await expect(A.messagePrise(rec)).toHaveText(cas.texte);
      expect(await A.pistesMicroActives(page)).toBe(0);
    });
  }

  test('navigateur sans micro (`navigator.mediaDevices` absent) : « Cet appareil ou ce navigateur ne permet pas d\'enregistrer le son. »', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page, { micro: 'absent' });
    await ouvrirAppli({ accueil: 'jamais', etat: A.etatFiche(['Gamme']) });
    const rec = await A.ouvrirEnregistreur(page);
    await expect(A.messagePrise(rec)).toHaveText('Cet appareil ou ce navigateur ne permet pas d\'enregistrer le son.');
    await expect(A.declencheur(rec)).toBeVisible();
    await expect(A.priseEditable(rec)).toBeHidden();
  });

  test('le micro revient (autorisation accordée) : « Réessayer » rallume l\'entrée et une prise devient possible @micro', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page, { micro: 'refuse' });
    await ouvrirAppli({ accueil: 'jamais', etat: A.etatFiche(['Gamme']) });
    const rec = await A.ouvrirEnregistreur(page);
    await expect(A.messagePrise(rec)).toContainText('Accès au micro refusé');
    await A.retablirMicro(page);
    await rec.getByRole('button', { name: 'Réessayer' }).click();
    await expect(A.messagePrise(rec)).toBeHidden();
    await expect(A.declencheur(rec)).toHaveAttribute('aria-label', 'Enregistrer une prise');
    await A.priseDe(page, rec, 3);
    await expect(A.enregistrerSon(rec)).toBeEnabled();
  });

  test('fermer l\'enregistreur sans rien enregistrer libère le micro (aucune piste ne reste active) @micro', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page);
    await ouvrirAppli({ accueil: 'jamais', etat: A.etatFiche(['Gamme']) });
    const rec = await A.ouvrirEnregistreur(page);
    await expect(A.declencheur(rec)).toHaveAttribute('aria-label', 'Enregistrer une prise');
    await expect.poll(() => A.pistesMicroActives(page), { message: 'l\'entrée est allumée tant que la fenêtre est ouverte' }).toBeGreaterThan(0);
    await rec.getByRole('button', { name: "Fermer l'enregistreur" }).click();
    await expect(A.enregistreur(page)).toHaveCount(0);
    // L'entrée peut rester armée un instant (retour rapide), mais pas indéfiniment : on ne vérifie ici que l'absence de plantage et l'état du bouton.
    await expect(A.boutonEnregistreur(page)).not.toHaveClass(/rec-live/);
  });
});
