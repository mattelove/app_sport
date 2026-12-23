// Page Séances : la liste, et le détail d'une séance dans le panneau.
const etatSeances = document.getElementById('seances-etat');
const listeSeances = document.getElementById('seances-liste');
const blocErreurSeances = document.getElementById('seances-erreur');
const texteErreurSeances = document.getElementById('seances-erreur-texte');

let clientSeances = null;
let chargementSeances = 0; // Numéro du dernier chargement : une réponse plus ancienne est ignorée.

// Les textes de la base passent toujours par textContent, jamais par du HTML.
function creer(balise, classe, texte) {
  const element = document.createElement(balise);
  if (classe) element.className = classe;
  if (texte !== undefined) element.textContent = texte;
  return element;
}

// -- Chargement -------------------------------------------------------------

async function chargerSeances(client) {
  viderSeances();
  clientSeances = client;
  const numero = chargementSeances;
  etatSeances.textContent = 'Chargement…';
  try {
    const seances = await lireSeancesFaites(client);
    if (numero !== chargementSeances) return;
    etatSeances.textContent = seances.length ? '' : 'Aucune séance pour l’instant.';
    listeSeances.replaceChildren(...seances.map(creerLigneSeance));
  } catch (error) {
    if (numero !== chargementSeances) return;
    console.warn('Chargement des séances impossible :', error.message);
    etatSeances.textContent = '';
    texteErreurSeances.textContent = error.injoignable
      ? SERVEUR_INJOIGNABLE
      : 'Impossible de charger les séances pour le moment.';
    blocErreurSeances.hidden = false;
  }
}

// Efface tout, à l'écran comme en mémoire (les séances ne sont gardées que par les lignes de la liste).
function viderSeances() {
  chargementSeances++;
  clientSeances = null;
  fermerPanneau();
  listeSeances.replaceChildren();
  etatSeances.textContent = '';
  texteErreurSeances.textContent = '';
  blocErreurSeances.hidden = true;
}

document.getElementById('seances-reessayer').addEventListener('click', () => {
  chargerSeances(clientSeances);
});

// -- Liste ------------------------------------------------------------------

function creerLigneSeance(seance) {
  const bouton = creer('button', 'seance');
  bouton.type = 'button';

  const textes = creer('span', 'seance-textes');
  const noms = seance.session_exercises.map((ex) => ex.exercises.name).join(', ');
  textes.append(creer('span', 'seance-nom', seance.name), creer('span', 'seance-exercices', noms));

  const chiffres = creer('span', 'seance-chiffres');
  const aDesSeries = seance.session_exercises.some((ex) => ex.sets.length);
  chiffres.append(
    creer('span', 'seance-date', formatDateCourte(seance.date)),
    creer('span', 'seance-charge', aDesSeries ? formatPoids(chargeSeance(seance)) : ''),
  );

  bouton.append(textes, chiffres);
  bouton.addEventListener('click', () => {
    ouvrirPanneau(creerDetailSeance(seance), seance.name, bouton, () => {
      bouton.removeAttribute('aria-current');
    });
    bouton.setAttribute('aria-current', 'true');
  });

  const ligne = creer('li');
  ligne.append(bouton);
  return ligne;
}

// -- Détail -----------------------------------------------------------------

function creerDetailSeance(seance) {
  const detail = creer('article', 'detail');
  detail.append(
    creer('h2', 'detail-nom', seance.name),
    creer('p', 'detail-date', formatDateLongue(seance.date)),
  );
  if (seance.note) detail.append(creer('p', 'note', seance.note));
  detail.append(...regrouperSupersets(seance.session_exercises).map(creerBloc));
  return detail;
}

// Un exercice seul, ou tous ceux d'un superset.
function creerBloc(exercices) {
  const enEmom = exercices.filter((ex) => ex.format === 'emom');
  const minutes = minutesEmom(enEmom);
  const duree = `EMOM ${minutes.flat().length} min`;
  const minutesDe = (ex) => minutes[enEmom.indexOf(ex)];

  if (exercices.length === 1) {
    return creerExercice(exercices[0], minutesDe(exercices[0]), enEmom.length ? duree : '');
  }

  // Superset en EMOM : la durée est commune, elle va donc avec la mention « Superset ».
  const toutEnEmom = enEmom.length === exercices.length;
  const superset = creer('section', 'superset');
  superset.append(
    creer('p', 'mention', toutEnEmom ? `Superset · ${duree}` : 'Superset'),
    ...exercices.map((ex) =>
      creerExercice(ex, minutesDe(ex), !toutEnEmom && ex.format === 'emom' ? duree : '')),
  );
  return superset;
}

// minutes : une par série pour un EMOM, sinon undefined.
function creerExercice(exercice, minutes, mention) {
  const { name, measure } = exercice.exercises;
  const bloc = creer('section', 'exercice');

  const titre = creer('h3', 'exercice-nom', name);
  if (mention) titre.append(' ', creer('span', 'mention', mention));
  bloc.append(titre);

  if (exercice.sets.length) {
    const series = creer('ul', 'series');
    for (const { serie, rangs } of regrouperSeries(exercice.sets)) {
      const quantite = formatQuantite(quantiteSerie(serie), measure);
      let texte = quantite;
      if (minutes) texte = `${formatMinutes(rangs.map((rang) => minutes[rang]))} · ${quantite}`;
      else if (rangs.length > 1) texte = `${rangs.length} × ${quantite}`;

      const ligne = creer('li');
      ligne.append(creer('span', '', texte), creer('span', 'poids', formatPoids(serie.weight_kg)));
      series.append(ligne);
    }
    bloc.append(series, creer('p', 'bilan', formatBilan(bilanExercice(exercice), measure)));
  } else {
    bloc.append(creer('p', 'bilan', 'Aucune série'));
  }

  if (exercice.note) bloc.append(creer('p', 'note', exercice.note));
  return bloc;
}
