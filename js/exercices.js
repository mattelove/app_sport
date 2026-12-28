// Page Exercices : la liste, et l'historique d'un exercice dans le panneau.
brancherPage('page-exercices', 'Aucun exercice pour l’instant.', (seances) =>
  regrouperParExercice(seances).map(creerLigneExercice));

function creerLigneExercice(exercice) {
  const bouton = creer('button', 'seance');
  bouton.type = 'button';

  const textes = creer('span', 'seance-textes');
  textes.append(creer('span', 'seance-nom', exercice.name));

  const chiffres = creer('span', 'seance-chiffres');
  chiffres.append(
    creer('span', 'seance-date', formatDateCourte(exercice.passages[0].seance.date)),
    creer('span', 'seance-charge', compter(exercice.passages.length, 'séance')),
  );

  bouton.append(textes, chiffres);
  bouton.addEventListener('click', () => {
    const { contenu, arreter } = creerHistorique(exercice);
    ouvrirPanneau(contenu, exercice.name, bouton, () => {
      arreter();
      bouton.removeAttribute('aria-current');
    });
    bouton.setAttribute('aria-current', 'true');
  });

  const ligne = creer('li');
  ligne.append(bouton);
  return ligne;
}

// arreter : à appeler quand le contenu ne sert plus.
function creerHistorique(exercice) {
  const contenu = creer('article', 'detail');
  const graphiques = creerGraphiques(exercice);

  const passages = creer('ul', 'passages');
  passages.append(...exercice.passages.map((passage) => creerPassage(passage, exercice, contenu)));

  contenu.append(creer('h2', 'detail-nom', exercice.name), passages, ...graphiques.elements);
  return { contenu, arreter: graphiques.arreter };
}

// Une séance de l'exercice. Le clic montre toute la séance, à la place de l'historique.
function creerPassage({ seance, sets, bilan }, exercice, historique) {
  const bouton = creer('button', 'passage');
  bouton.type = 'button';
  bouton.append(
    creer('span', 'passage-date', formatDateCourte(seance.date)),
    creer('span', 'passage-series', sets.length ? resumerSeries(sets, exercice.measure) : 'Aucune série'),
    creer('span', 'passage-charge', sets.length ? formatPoids(bilan.charge) : ''),
  );

  bouton.addEventListener('click', () => {
    const retour = creer('button', 'retour', `‹ ${exercice.name}`);
    retour.type = 'button';
    retour.setAttribute('aria-label', `Retour à ${exercice.name}`);
    const detail = creerDetailSeance(seance);
    detail.prepend(retour);
    const defilement = remplacerPanneau(detail, seance.name);
    retour.addEventListener('click', () => {
      remplacerPanneau(historique, exercice.name, defilement, bouton);
    });
  });

  const ligne = creer('li');
  ligne.append(bouton);
  return ligne;
}
