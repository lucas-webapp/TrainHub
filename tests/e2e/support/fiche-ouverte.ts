// AIDE commune : ce qui distingue une fiche OUVERTE (exercice ou morceau) d'une ligne fermée (v312) — un cadre complet de 2 px, un bandeau de titre teinté et un fond teinté.
// Les couleurs sont lues telles que le navigateur les calcule ; on les compare entre elles (jamais à une valeur en dur : la couleur du chapitre et le thème changent).
import type { Locator } from '@playwright/test';

export const aspectFiche = (fiche: Locator) => fiche.evaluate((el) => {
  const cs = getComputedStyle(el), r = el.getBoundingClientRect(), ligne = el.querySelector('.exercise-row') as HTMLElement, l = ligne.getBoundingClientRect(), cl = getComputedStyle(ligne);
  const cotes = [cs.borderTopColor, cs.borderRightColor, cs.borderBottomColor, cs.borderLeftColor];
  const transparent = (c: string) => c === 'transparent' || /[,/]\s*0\)$/.test(c);
  return {
    cadre: cotes[0], cadreComplet: new Set(cotes).size === 1,
    // 2e pixel du cadre : une ombre nette de 1 px tout autour, de la même couleur que la bordure (sans effet sur la mise en page)
    doubleTrait: cs.boxShadow.includes(`${cotes[0]} 0px 0px 0px 1px`),
    bandeau: !transparent(cl.backgroundColor), bandeauBordABord: Math.abs(l.left - r.left - 1) < 0.6 && Math.abs(r.right - l.right - 1) < 0.6 && Math.abs(l.top - r.top - 1) < 0.6,
    fond: `${cs.backgroundColor} ${cs.backgroundImage}`, gauche: Math.round(r.left), largeur: Math.round(r.width),
  };
});
