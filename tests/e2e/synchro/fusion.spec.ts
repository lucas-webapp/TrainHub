// MODULE « synchro » — LA FUSION DE DEUX VERSIONS (SY-04, v310), essayée à part : les fonctions pures de script.js (entre FUSION:DEBUT et FUSION:FIN), sans navigateur. Des bibliothèques tirées au hasard
// (graine fixe) sont modifiées de deux côtés ; quel que soit le côté qui l'emporte, rien de ce qui a été ajouté ou changé ne doit manquer, et rien ne disparaît sans être à la corbeille.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';

const source = readFileSync(path.join(__dirname, '../../../script.js'), 'utf8').match(/\/\/ FUSION:DEBUT[^\n]*\n([\s\S]*?)\/\/ FUSION:FIN/)![1];
const { syncPrint, syncMerge, syncIndex, syncHash } = new Function(`${source}; return { syncPrint, syncMerge, syncIndex, syncHash };`)() as any;
const copie = <T>(x: T): T => JSON.parse(JSON.stringify(x));

/** Tirage reproductible (mulberry32). */
function hasard(graine: number) {
  let a = graine >>> 0;
  const r = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { n: (max: number) => Math.floor(r() * max), un: <T>(l: T[]) => l[Math.floor(r() * l.length)], si: (p: number) => r() < p };
}
let compteur = 0;
const id = (p: string) => `${p}${++compteur}`;
const exo = (titre: string) => ({ id: id('e'), title: titre, notes: '', links: [], files: [], images: [], favorite: false, archived: false, updatedAt: 1 });
const dossier = (nom: string, exercises: any[] = [], folders: any[] = []) => ({ id: id('f'), name: nom, folders, exercises });
function bibliotheque(h: ReturnType<typeof hasard>) {
  return {
    updatedAt: 100, activeInstrumentId: '',
    instruments: [0, 1].map((i) => ({ id: id('i'), name: `Espace ${i}`, categories: Array.from({ length: 1 + h.n(3) }, (_, c) => dossier(`Chapitre ${c}`, Array.from({ length: h.n(4) }, (_, e) => exo(`Exo ${i}.${c}.${e}`)), h.si(0.5) ? [dossier('Sous', [exo('Profond')])] : [])) })),
    settings: { trash: [] as any[], guidedSessions: [0, 1].map((n) => ({ id: id('s'), name: `Session ${n}`, steps: [n] })), sessionPlan: [{ id: id('p'), date: '2026-12-01' }], prefs: { a: 1 }, metronome: { bpm: 80, presets: [{ id: id('m'), bpm: 90 }] } as any },
  };
}
/** Quelques gestes d'un côté. Rend ce qui doit se retrouver : textes écrits (uniques), et ce que ce côté a supprimé. */
function modifier(etat: any, h: ReturnType<typeof hasard>, cote: string) {
  const ecrits = new Map<string, string>(), supprimes = new Set<string>();   // id → texte, id
  for (let k = h.n(5); k >= 0; k--) {
    const x = syncIndex(etat), exos = Object.values<any>(x.e), dossiers = Object.values<any>(x.f), marque = `${cote}#${++compteur}`;
    if (!dossiers.length) break;
    const geste = h.n(9), e = exos.length ? h.un(exos) : null, f = h.un(dossiers);
    if (geste <= 1 || !e) { const n = exo(marque); f.o.exercises.splice(h.n(f.o.exercises.length + 1), 0, n); ecrits.set(n.id, marque); }
    else if (geste <= 3) { e.o.notes = marque; ecrits.set(e.o.id, marque); }
    else if (geste === 4) { e.list.splice(e.list.indexOf(e.o), 1); etat.settings.trash.unshift({ id: id('t'), type: 'exercise', data: e.o }); supprimes.add(e.o.id); ecrits.delete(e.o.id); }
    else if (geste === 5) { e.list.splice(e.list.indexOf(e.o), 1); f.o.exercises.push(e.o); }                                          // rangé ailleurs
    else if (geste === 6) { f.o.folders.push(dossier(marque)); ecrits.set('nom:' + marque, marque); }
    else if (geste === 7) { const n = { id: id('s'), name: marque, steps: [1] }; etat.settings.guidedSessions.push(n); ecrits.set('nom:' + n.id, marque); }
    else if (dossiers.length > 2) {
      f.list.splice(f.list.indexOf(f.o), 1); etat.settings.trash.unshift({ id: id('t'), type: 'folder', data: f.o });
      const dedans = syncIndex({ instruments: [{ id: 'x', categories: [f.o] }] });
      Object.keys(dedans.e).forEach((i) => { supprimes.add(i); ecrits.delete(i); });
      Object.values<any>(dedans.f).forEach((d) => ecrits.delete('nom:' + d.o.name));
    }
  }
  return { ecrits, supprimes };
}

const verifier = (ok: boolean, message: () => string) => { if (!ok) throw new Error(message()); };   // des centaines de milliers de fois : `expect` y passerait des minutes

test.describe('Synchro : fusion de deux versions @synchro', () => {
  test.beforeEach(({}, testInfo) => { test.skip(testInfo.project.name !== 'chromium', 'calcul pur, sans navigateur : une fois suffit'); });
  test('4 000 paires de modifications au hasard : rien d\'écrit ne manque, aucun doublon d\'identifiant, rien ne disparaît hors corbeille @critique', () => {
    for (let graine = 1; graine <= 4000; graine++) {
      const h = hasard(graine), base = bibliotheque(h), avant = syncPrint(base), a: any = copie(base), b: any = copie(base);
      const ma = modifier(a, h, 'A'), mb = modifier(b, h, 'B');
      for (const [gagne, perd, sens] of [[a, b, 'A gagne'], [b, a, 'B gagne']] as const) {
        const r = syncMerge(copie(gagne), copie(perd), avant, () => id('n')), x = syncIndex(r.state), texte = JSON.stringify([r.state.instruments, r.state.settings.guidedSessions]), dit = `graine ${graine}, ${sens}`;
        const ids: string[] = []; r.state.instruments.forEach((i: any) => (function voir(l: any[]) { l.forEach((f) => { ids.push(f.id, ...f.exercises.map((e: any) => e.id)); voir(f.folders); }); })(i.categories));
        verifier(new Set(ids).size === ids.length, () => `${dit} : identifiants en double`);
        for (const [cle, marque] of [...ma.ecrits, ...mb.ecrits]) verifier(texte.includes(`"${marque}"`), () => `${dit} : « ${marque} » (${cle}) manque`);
        const corbeille = JSON.stringify(r.state.settings.trash);
        for (const e of Object.keys(syncIndex(base).e)) if (!x.e[e]) {
          verifier(ma.supprimes.has(e) || mb.supprimes.has(e), () => `${dit} : ${e} a disparu sans que personne l'ait supprimé`);
          verifier(corbeille.includes(`"${e}"`), () => `${dit} : ${e} n'est pas à la corbeille`);
        }
        else verifier(!corbeille.includes(`"id":"${e}"`), () => `${dit} : ${e} est à la fois dans la bibliothèque et à la corbeille`);
      }
    }
  });

  test('un seul côté a changé : le résultat est exactement sa version ; rien n\'a changé : aucun report', () => {
    for (let graine = 1; graine <= 600; graine++) {
      const h = hasard(graine), base = bibliotheque(h), avant = syncPrint(base), a: any = copie(base);
      modifier(a, h, 'A');
      const garde = syncMerge(copie(a), copie(base), avant, () => id('n'));
      verifier(garde.n === 0 && JSON.stringify(garde.state) === JSON.stringify(a), () => `graine ${graine} : la version la plus récente a été modifiée`);
      const repris = syncMerge(copie(base), copie(a), avant, () => id('n'));
      verifier(!repris.both.length, () => `graine ${graine} : copie en double`);
      const pa = syncPrint(a), pr = syncPrint(repris.state);
      for (const k of Object.keys(pa)) verifier(pr[k] === pa[k], () => `graine ${graine} : ${k} pas repris (${pr[k]} au lieu de ${pa[k]})`);
      for (const k of Object.keys(pr)) if (/^e\//.test(k)) verifier(k in pa, () => `graine ${graine} : ${k} supprimé par A, revenu`);
    }
  });

  test('même exercice changé des deux côtés : les deux versions sont gardées, la plus récente à sa place ; un simple favori ou « envoyé » ne fait pas de copie', () => {
    const base: any = bibliotheque(hasard(7)), e0 = exo('Riff'); base.instruments[0].categories[0].exercises.push(e0);
    const avant = syncPrint(base), a: any = copie(base), b: any = copie(base), dans = (s: any) => syncIndex(s).e[e0.id].o;
    dans(a).notes = 'note du téléphone'; dans(b).notes = 'note de l\'ordinateur';
    const r = syncMerge(copie(b), copie(a), avant, () => 'copie');
    expect(r.both).toEqual(['Riff']);
    expect(r.state.instruments[0].categories[0].exercises.slice(-2).map((e: any) => [e.id, e.title, e.notes])).toEqual([[e0.id, 'Riff', 'note de l\'ordinateur'], ['copie', 'Riff (autre version)', 'note du téléphone']]);
    const c: any = copie(base), d: any = copie(base);
    dans(c).favorite = true; dans(d).inProgress = true;
    expect(syncMerge(copie(c), copie(d), avant, () => 'copie').both).toEqual([]);
  });

  test('supprimé d\'un côté, retouché de l\'autre : il revient, une seule fois, et quitte la corbeille ; note de dossier effacée : elle reste effacée', () => {
    const base: any = bibliotheque(hasard(11)), e0 = exo('Riff'), f = base.instruments[0].categories[0]; f.exercises.push(e0); f.note = 'rappel';
    const avant = syncPrint(base), a: any = copie(base), b: any = copie(base), fa = a.instruments[0].categories[0], fb = b.instruments[0].categories[0];
    fa.exercises.pop(); a.settings.trash.unshift({ id: 'tr', type: 'exercise', data: copie(e0) }); delete fa.note;
    fb.exercises.at(-1).notes = 'travaillé';
    for (const [g, p] of [[a, b], [b, a]]) {
      const r = syncMerge(copie(g), copie(p), avant, () => 'copie'), dossierFinal = r.state.instruments[0].categories[0];
      expect(dossierFinal.exercises.filter((e: any) => e.id === e0.id).map((e: any) => e.notes)).toEqual(['travaillé']);
      expect(r.state.settings.trash).toEqual([]);
      expect(dossierFinal.note).toBeUndefined();
    }
  });

  test('empreinte : l\'ordre des champs, les champs vides et les horodatages ne comptent pas ; le contenu, si', () => {
    expect(syncHash({ a: 1, b: [1, 2], updatedAt: 5 })).toBe(syncHash({ updatedAt: 9, b: [1, 2], a: 1, files: [], note: '', x: null, favorite: false }));
    expect(syncHash({ tempoGoal: false })).not.toBe(syncHash({}));
    expect(syncHash({ a: '1' })).not.toBe(syncHash({ a: 1 }));
  });
});
