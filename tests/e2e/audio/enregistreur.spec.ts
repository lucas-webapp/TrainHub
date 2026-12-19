// MODULE « audio » — ENREGISTREUR RAPIDE (`#rec-btn`) avec le FAUX MICRO du navigateur (Chromium, Edge, Firefox ; pas WebKit : tests `@micro`). Observé en boîte noire (13/12/2026) : « Enregistrer une prise » → « Arrêter
// l'enregistrement » ; la prise s'édite (même bande d'onde que « Modifier le son »), RIEN n'est rangé tout seul : « Où ranger l'enregistrement » (Exercice en cours / Mes enregistrements / Un autre exercice… / Nouvel exercice
// dans un dossier…) + « Enregistrer » ; Supprimer demande confirmation ; la prise non rangée survit au rechargement ; l'enregistrement continue fenêtre fermée (le bouton de la barre clignote) ; le métronome de l'appli peut
// accompagner la prise (décompte de 4 temps). On vérifie l'état (boutons, minuteur, fichiers rangés), jamais le son : le faux micro de Chromium ne joue qu'un bip.
import { test, expect } from '../support/fixtures';
import * as A from './aide-audio';

const depart = (titres = ['Gamme']) => ({ accueil: 'jamais' as const, etat: A.etatFiche(titres) });

test.describe('Audio : enregistreur rapide (faux micro) @audio @micro', () => {
  test('ouvrir l\'enregistreur : l\'entrée par défaut et les entrées du navigateur sont proposées, rien ne s\'enregistre avant l\'appui @critique', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page);
    await ouvrirAppli(depart());
    const rec = await A.ouvrirEnregistreur(page);
    await expect(rec.locator('.rec-title-text')).toHaveText('Enregistreur');
    await expect(A.declencheur(rec)).toHaveAttribute('aria-label', /^(Enregistrer une prise|Activer l'entrée audio et enregistrer)$/);
    await expect(A.tempsPrise(rec)).toHaveText('00:00');
    const entrees = rec.getByLabel('Entrée audio (micro ou carte son)');
    await expect(entrees.locator('option').first()).toHaveText('Entrée par défaut du système');
    await expect(entrees.locator('option')).not.toHaveCount(1);   // au moins un micro (le faux micro du navigateur)
    await expect(A.priseEditable(rec)).toBeHidden();
    await expect(A.boutonEnregistreur(page)).not.toHaveClass(/rec-live/);
    await rec.getByRole('button', { name: "Fermer l'enregistreur" }).click();
    await expect(A.enregistreur(page)).toHaveCount(0);
  });

  test('une prise : le bouton devient « Arrêter », le minuteur avance, les réglages se figent ; l\'arrêt donne une prise à éditer, nommée et datée @critique', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page);
    await ouvrirAppli(depart());
    const rec = await A.ouvrirEnregistreur(page);
    await A.declencheur(rec).click();
    await expect(A.declencheur(rec)).toHaveAttribute('aria-label', "Arrêter l'enregistrement");
    await expect(A.boutonEnregistreur(page)).toHaveClass(/rec-live/);
    await expect(rec.getByLabel('Entrée audio (micro ou carte son)')).toBeDisabled();
    await expect.poll(() => A.tempsPrise(rec).innerText()).toMatch(/^00:0[2-9]$/);
    expect((await A.appelsMicro(page)).length).toBeGreaterThanOrEqual(1);
    await A.declencheur(rec).click();
    await expect(A.priseEditable(rec)).toBeVisible();
    await expect(A.boutonEnregistreur(page)).not.toHaveClass(/rec-live/);
    await expect(A.boutonEnregistreur(page)).toHaveClass(/rec-pending/);   // une prise attend d'être rangée
    await expect(A.nomPrise(rec)).toHaveValue(/^Enregistrement \d{1,2} \S+\.? \d{1,2}:\d\d$/);
    const dureeOnde = await A.dureeDeLaPrise(rec);   // la durée de la prise, lue sur la bande d'onde (voir ENV-AU-01 : jamais plus que le minuteur)
    expect(dureeOnde).toBeGreaterThan(0);
    expect(dureeOnde).toBeLessThanOrEqual(5);
    await expect(A.destinationPrise(rec)).toHaveValue('ctx');
    await expect(A.enregistrerSon(rec)).toBeEnabled();
    await expect(A.boutonOnde(rec, 'Supprimer')).toBeVisible();
  });

  test('ranger une prise dans « Mes enregistrements » : un chapitre est créé, la prise y devient un exercice avec son fichier audio @critique', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page);
    await ouvrirAppli(depart());
    const rec = await A.ouvrirEnregistreur(page);
    await A.priseDe(page, rec, 3);
    await A.destinationPrise(rec).selectOption('lib');
    await A.nomPrise(rec).fill('Ma prise');
    await A.enregistrerSon(rec).click();
    await expect(page.locator('.toast').filter({ hasText: 'Enregistré dans « Mes enregistrements » : « Ma prise »' })).toBeVisible();
    await expect(A.priseEditable(rec)).toBeHidden();
    await expect(A.boutonEnregistreur(page)).not.toHaveClass(/rec-pending/);
    const etat = await A.lireEtat(page);
    const chapitre = etat.instruments[0].categories.find((c: any) => c.name === 'Mes enregistrements');
    expect(chapitre).toBeTruthy();
    expect(chapitre.exercises).toHaveLength(1);
    expect(chapitre.exercises[0].title).toBe('Ma prise');
    expect(chapitre.exercises[0].files).toHaveLength(1);
    expect(chapitre.exercises[0].files[0]).toMatchObject({ name: 'Ma prise.mp3' })   // AU-02 (v291) : le nom enregistré garde l'extension;
    expect(chapitre.exercises[0].files[0].type).toMatch(/^audio\//);
    expect(chapitre.exercises[0].files[0].size).toBeGreaterThan(1000);
    // La liste de l'enregistreur annonce la prise.
    await expect(rec.locator('summary.rec-lib-sum, .rec-lib summary')).toContainText('Mes enregistrements (1)');
  });

  test('ranger une prise dans l\'exercice en cours (la fiche ouverte) : le fichier s\'ajoute à l\'exercice sans rien chercher dans les dossiers @critique', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page);
    await ouvrirAppli(depart(['Gamme']));
    await A.ouvrirTechnique(page);
    await expect(A.fiche(page, 'Gamme')).toBeVisible();
    const rec = await A.ouvrirEnregistreur(page);
    await expect(A.destinationPrise(rec).locator('option:checked')).toHaveText('Exercice en cours : « Gamme »');
    await A.priseDe(page, rec, 3);
    await A.nomPrise(rec).fill('Idée de gamme');
    await A.enregistrerSon(rec).click();
    await expect(page.locator('.toast').filter({ hasText: 'Enregistré dans « Gamme » : « Idée de gamme »' })).toBeVisible();
    await expect.poll(async () => (await A.exo(page, 'Gamme')).files.map((f: any) => f.name)).toEqual(['Idée de gamme.mp3']);   // AU-02 (v291) : extension gardée
    expect((await A.exo(page, 'Gamme')).files[0].type).toMatch(/^audio\//);
    // Dans la fiche : la puce du fichier (clic = lecteur).
    await expect(A.fiche(page, 'Gamme').getByRole('button', { name: /^Idée de gamme/ })).toBeVisible();
  });

  test('« Un autre exercice… » : la prise va dans l\'exercice choisi', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page);
    await ouvrirAppli(depart(['Gamme', 'Arpèges']));
    const rec = await A.ouvrirEnregistreur(page);
    await A.priseDe(page, rec, 3);
    await A.destinationPrise(rec).selectOption('pick');
    const choix = page.locator('.exercise-picker-panel');
    await expect(choix).toContainText('Ranger l\'enregistrement dans…');
    await choix.getByRole('button', { name: 'Tout déplier' }).click();
    await choix.getByText('Arpèges', { exact: true }).click();
    await expect(A.destinationPrise(rec).locator('option:checked')).toHaveText('Un exercice : « Arpèges »');
    await A.nomPrise(rec).fill('Essai');
    await A.enregistrerSon(rec).click();
    await expect(page.locator('.toast').filter({ hasText: 'Enregistré dans « Arpèges » : « Essai »' })).toBeVisible();
    expect((await A.exo(page, 'Arpèges')).files.map((f: any) => f.name)).toEqual(['Essai.mp3']);   // AU-02 (v291) : extension gardée
    expect((await A.exo(page, 'Gamme')).files).toEqual([]);
  });

  test('« Supprimer » demande confirmation : « Annuler » garde la prise, « Supprimer » la jette sans rien ranger @critique', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page);
    await ouvrirAppli(depart());
    const rec = await A.ouvrirEnregistreur(page);
    await A.priseDe(page, rec, 3);
    await A.boutonOnde(rec, 'Supprimer').click();
    const boite = page.getByRole('dialog', { name: 'Supprimer cet enregistrement ?' });
    await expect(boite).toBeVisible();
    await boite.getByRole('button', { name: 'Annuler' }).click();
    await expect(boite).toBeHidden();
    await expect(A.priseEditable(rec)).toBeVisible();
    await A.boutonOnde(rec, 'Supprimer').click();
    await boite.getByRole('button', { name: 'Supprimer' }).click();
    await expect(A.priseEditable(rec)).toBeHidden();
    await expect(A.boutonEnregistreur(page)).not.toHaveClass(/rec-pending/);
    await expect(A.tempsPrise(rec)).toHaveText('00:00');
    expect((await A.lireEtat(page)).instruments[0].categories.map((c: any) => c.name)).not.toContain('Mes enregistrements');
  });

  test('une prise non rangée survit au rechargement : le bouton reste « en attente » et la prise est retrouvée @critique', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page);
    await ouvrirAppli(depart());
    const rec = await A.ouvrirEnregistreur(page);
    await A.priseDe(page, rec, 3);
    const nom = await A.nomPrise(rec).inputValue();
    await expect(A.boutonEnregistreur(page)).toHaveClass(/rec-pending/);
    await expect.poll(() => A.memoire(page, 'trainhub.recPending.v1'), { message: 'la prise est mise de côté (nom, durée, taille)' }).not.toBeNull();
    const avant = await A.dureeDeLaPrise(rec);
    await page.reload();
    const rec2 = await A.ouvrirEnregistreur(page);
    await expect(A.priseEditable(rec2)).toBeVisible();   // la prise est retrouvée à l'ouverture de l'enregistreur
    await expect(A.nomPrise(rec2)).toHaveValue(nom);
    await expect(A.boutonEnregistreur(page)).toHaveClass(/rec-pending/);
    await expect.poll(() => A.dureeDeLaPrise(rec2)).toBeGreaterThan(0);
    expect(await A.dureeDeLaPrise(rec2)).toBeCloseTo(avant, 0);
  });

  test('l\'enregistrement continue fenêtre fermée : le bouton de la barre clignote ; la fenêtre rouverte retrouve la prise en cours', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page);
    await ouvrirAppli(depart());
    const rec = await A.ouvrirEnregistreur(page);
    await A.declencheur(rec).click();
    await expect(A.boutonEnregistreur(page)).toHaveClass(/rec-live/);
    await rec.getByRole('button', { name: "Fermer l'enregistreur" }).click();
    await expect(A.enregistreur(page)).toHaveCount(0);
    await expect(A.boutonEnregistreur(page)).toHaveClass(/rec-live/);
    const rec2 = await A.ouvrirEnregistreur(page);
    await expect(A.declencheur(rec2)).toHaveAttribute('aria-label', "Arrêter l'enregistrement");
    await expect.poll(() => A.tempsPrise(rec2).innerText()).toMatch(/^00:0[1-9]$/);
    await A.declencheur(rec2).click();
    await expect(A.priseEditable(rec2)).toBeVisible();
  });

  test('avec le métronome : un décompte de 4 temps précède la prise, le métronome de l\'appli démarre avec elle et s\'arrête avec elle', async ({ page, ouvrirAppli }) => {
    await A.espionnerSon(page);
    await ouvrirAppli(depart());
    const rec = await A.ouvrirEnregistreur(page);
    const metro = rec.getByRole('checkbox', { name: 'Métronome' });
    await metro.check();
    await expect(rec.getByLabel('Tempo du métronome (BPM)')).toBeVisible();
    await expect(rec.getByRole('checkbox', { name: 'Décompte' })).toBeChecked();
    await rec.getByLabel('Tempo du métronome (BPM)').fill('240');   // 4 temps en une seconde
    await rec.getByLabel('Tempo du métronome (BPM)').press('Enter');
    await A.declencheur(rec).click();
    await expect(A.declencheur(rec)).toHaveAttribute('aria-label', 'Annuler le décompte');
    await expect(A.tempsPrise(rec)).toHaveText(/^[1-4]$/);
    await expect(A.declencheur(rec)).toHaveAttribute('aria-label', "Arrêter l'enregistrement");
    await expect.poll(() => A.lignesDuJournal(page, /métronome lancé/)).not.toHaveLength(0);
    await expect.poll(() => A.tempsPrise(rec).innerText()).toMatch(/^00:0[1-9]$/);
    await A.declencheur(rec).click();
    await expect(A.priseEditable(rec)).toBeVisible();
    await expect.poll(() => A.lignesDuJournal(page, /métronome arrêté/)).not.toHaveLength(0);
  });
});
