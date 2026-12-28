// Panneau latéral, commun à toutes les pages. Il ne connaît pas ce qu'il affiche.
const blocPanneau = document.getElementById('panneau');
const contenuPanneau = document.getElementById('panneau-contenu');
let originePanneau = null;
let surFermeturePanneau = null;

// contenu : un élément HTML. origine : le bouton qui ouvre, il reprend le focus à la fermeture.
// surFermeture : appelée à la fermeture, ou quand un autre contenu le remplace.
function ouvrirPanneau(contenu, nom, origine, surFermeture) {
  surFermeturePanneau?.();
  originePanneau = origine;
  surFermeturePanneau = surFermeture;
  contenuPanneau.replaceChildren(contenu);
  blocPanneau.setAttribute('aria-label', nom);
  blocPanneau.hidden = false;
  blocPanneau.scrollTop = 0;
  blocPanneau.focus({ preventScroll: true });
}

// Change le contenu sans fermer : la ligne d'origine reste sélectionnée.
// defilement et focus servent à revenir là où on était. Renvoie le défilement quitté.
function remplacerPanneau(contenu, nom, defilement = 0, focus = blocPanneau) {
  const quitte = blocPanneau.scrollTop;
  contenuPanneau.replaceChildren(contenu);
  blocPanneau.setAttribute('aria-label', nom);
  blocPanneau.scrollTop = defilement;
  focus.focus({ preventScroll: true });
  return quitte;
}

function fermerPanneau() {
  if (blocPanneau.hidden) return;
  let aRefocaliser = null;
  // Si le focus est ailleurs (liste, navigation), on ne le déplace pas.
  if (blocPanneau.contains(document.activeElement)) aRefocaliser = originePanneau;
  blocPanneau.hidden = true;
  blocPanneau.removeAttribute('aria-label');
  contenuPanneau.replaceChildren();
  const prevenir = surFermeturePanneau;
  originePanneau = null;
  surFermeturePanneau = null;
  prevenir?.();
  aRefocaliser?.focus({ preventScroll: true });
}

document.getElementById('panneau-fermer').addEventListener('click', fermerPanneau);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') fermerPanneau();
});
window.addEventListener('hashchange', fermerPanneau);
