// MODULE « audio » — ENREGISTREUR AU TÉLÉPHONE (Pixel 7, faux micro de Chromium ; l'iPhone sous Linux n'a ni faux micro ni MediaRecorder : à vérifier sur iPhone, voir le rapport). Observé le 13/12/2026 : le bouton « Enregistreur rapide »
// reste dans la barre du haut au téléphone ; la fenêtre s'ouvre à l'écran ; la prise se range comme sur ordinateur.
import { test, expect } from '../support/fixtures';
import * as A from './aide-audio';

test.describe('Audio : enregistreur au téléphone @audio @mobile @micro', () => {
  test('la fenêtre tient dans l\'écran, une prise de 3 s se range dans « Mes enregistrements » @critique', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page);
    await ouvrirAppli({ accueil: 'jamais', etat: A.etatFiche(['Gamme']) });
    const rec = await A.ouvrirEnregistreur(page);
    const vue = page.viewportSize()!;
    const r = (await A.enregistreur(page).boundingBox())!;
    expect(r.x).toBeGreaterThanOrEqual(0);
    expect(r.x + r.width).toBeLessThanOrEqual(vue.width);
    expect(r.y).toBeGreaterThanOrEqual(0);
    expect(r.y + r.height).toBeLessThanOrEqual(vue.height + 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(vue.width);
    await A.priseDe(page, rec, 3);
    await A.destinationPrise(rec).selectOption('lib');
    await expect(A.enregistrerSon(rec), 'v303 : visible sans défiler').toBeInViewport({ ratio: 1 });
    await A.enregistrerSon(rec).click();
    await expect(A.priseRangee(rec)).toContainText('rangée dans « Mes enregistrements »');
    await expect.poll(async () => (await A.lireEtat(page)).instruments[0].categories.map((c: any) => c.name)).toContain('Mes enregistrements');
  });
});
