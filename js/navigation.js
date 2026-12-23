// Une page = une adresse (#seances). Le bouton Précédent du navigateur fonctionne donc tout seul.
const PAGES = ['exercices', 'seances', 'calendrier'];
const PAGE_ACCUEIL = 'seances';

function afficherPage() {
  let page = location.hash.slice(1);
  if (!PAGES.includes(page)) {
    page = PAGE_ACCUEIL;
    history.replaceState(null, '', '#' + page);
  }
  for (const nom of PAGES) {
    document.getElementById('page-' + nom).hidden = nom !== page;
    const lien = document.querySelector(`.nav a[href="#${nom}"]`);
    if (nom === page) lien.setAttribute('aria-current', 'page');
    else lien.removeAttribute('aria-current');
  }
}

function allerAccueil() {
  history.replaceState(null, '', '#' + PAGE_ACCUEIL);
  afficherPage();
}

window.addEventListener('hashchange', afficherPage);
afficherPage();
