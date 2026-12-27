// MODULE « outils » — BARRE DU HAUT (v306, 27/12/2026) : l'accordeur est toujours visible ; l'enregistreur et le lecteur audio, moins utilisés, sont dans « Outils ». L'enregistreur revient en tête de la barre
// tant qu'une prise est en cours ou attend d'être rangée, sans rien décaler ; « Outils » est allumé tant qu'une de ses fenêtres est ouverte.
import { test, expect } from '../support/fixtures';
import * as A from '../audio/aide-audio';

test.describe('Barre du haut : accordeur, « Outils » @outils', () => {
  test('l\'accordeur est toujours dans la barre, et s\'ouvre d\'un seul geste ; l\'enregistreur et le lecteur sont dans « Outils » @critique @smoke', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page, { micro: 'tonalite' });
    await ouvrirAppli({ accueil: 'jamais', etat: A.etatFiche(['Gamme']) });
    const barre = page.locator('.top-bar');
    await expect(barre.getByRole('button', { name: 'Accordeur', exact: true })).toBeInViewport({ ratio: 1 });
    await expect(barre.getByRole('button', { name: /Enregistreur|Lecteur audio/ })).toHaveCount(0);
    await A.boutonOutils(page).click();
    await expect(page.getByRole('menuitem')).toHaveText(['Gammes et arpèges', 'Harmonie', 'Aides (cercle des quintes…)', 'Enregistreur', 'Lecteur audio']);
    await page.keyboard.press('Escape');
    await A.ouvrirAccordeur(page);
    await expect(A.accordeur(page).getByText('Source :')).toBeVisible();
  });

  for (const largeur of [900, 1024, 1280, 1440]) {
    test(`à ${largeur} px, l'accordeur est visible et la barre ne prend pas plus de lignes pendant une prise @micro @ordinateur`, async ({ page, ouvrirAppli }) => {
      await page.setViewportSize({ width: largeur, height: 800 });
      await A.espionnerSon(page);
      await ouvrirAppli({ accueil: 'jamais', etat: A.etatFiche(['Gamme']) });
      await expect(A.boutonAccordeur(page)).toBeInViewport({ ratio: 1 });
      const places = () => page.locator('.top-actions > button:visible:not(#rec-btn)').evaluateAll((l) => l.map((b) => { const r = b.getBoundingClientRect(); return `${b.id} ${Math.round(r.x)} ${Math.round(r.y)}`; }));
      const haut = () => page.locator('.top-bar').evaluate((b) => b.getBoundingClientRect().height);
      const avant = await places(), h = await haut();
      const rec = await A.ouvrirEnregistreur(page);
      await A.declencheur(rec).click();
      await expect(A.boutonEnregistreur(page)).toBeVisible();
      expect(await haut()).toBe(h);
      expect(await places(), 'aucun autre bouton ne bouge').toEqual(avant);
    });
  }

  test('prise en cours puis en attente : l\'enregistreur revient dans la barre, y compris après rechargement, et repart dans « Outils » une fois la prise jetée @critique @micro', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page);
    await ouvrirAppli({ accueil: 'jamais', etat: A.etatFiche(['Gamme']) });
    const bouton = A.boutonEnregistreur(page);
    await expect(bouton).toBeHidden();
    let rec = await A.ouvrirEnregistreur(page);
    await expect(bouton, 'rien en cours : il reste dans « Outils »').toBeHidden();
    await expect(A.boutonOutils(page)).toHaveClass(/\bactive\b/);
    await A.declencheur(rec).click();
    await expect(A.declencheur(rec)).toHaveText('Arrêter');
    await rec.getByRole('button', { name: 'Fermer l\'enregistreur' }).click();
    await expect(A.boutonOutils(page)).not.toHaveClass(/\bactive\b/);
    await expect(bouton).toBeInViewport({ ratio: 1 });
    await expect(bouton).toHaveClass(/rec-live/);
    await expect(bouton).toHaveAccessibleName(/enregistrement en cours/);
    await bouton.click();   // un geste pour revenir arrêter la prise
    rec = A.enregistreur(page);
    await expect.poll(() => A.tempsPrise(rec).innerText(), { message: 'une vraie prise, pas un appui aussitôt relâché' }).toMatch(/^00:0[2-9]$/);
    await A.declencheur(rec).click();
    await expect(A.priseEditable(rec)).toBeVisible();
    await rec.getByRole('button', { name: 'Fermer l\'enregistreur' }).click();
    await expect(bouton).toHaveClass(/rec-pending/);
    await expect(bouton).toHaveAccessibleName(/une prise à ranger/);
    await page.reload();
    await expect(bouton, 'la prise non rangée est signalée dès l\'ouverture').toBeVisible();
    await bouton.click();
    await rec.getByRole('button', { name: 'Jeter' }).click();
    await page.getByRole('dialog', { name: 'Jeter cette prise ?' }).getByRole('button', { name: 'Jeter' }).click();
    await expect(A.priseEditable(rec)).toBeHidden();
    await expect(bouton).toBeHidden();
  });
});
