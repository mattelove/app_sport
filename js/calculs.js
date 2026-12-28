// Calculs et mises en forme, sans rien lire ni afficher : réutilisables par toutes les pages.
// Rien n'est enregistré : totaux et moyennes sont recalculés à chaque affichage.

// -- Charges ----------------------------------------------------------------

// Reps d'une série, ou secondes en isométrie.
function quantiteSerie(serie) {
  return serie.reps ?? serie.seconds ?? 0;
}

// { series, quantite, charge, moyenne } d'un exercice. La charge est le lest, jamais le poids du corps.
function bilanExercice(exercice) {
  let quantite = 0;
  let charge = 0;
  for (const serie of exercice.sets) {
    quantite += quantiteSerie(serie);
    charge += quantiteSerie(serie) * serie.weight_kg;
  }
  return {
    series: exercice.sets.length,
    quantite,
    charge,
    moyenne: quantite > 0 ? charge / quantite : 0,
  };
}

function chargeSeance(seance) {
  return seance.session_exercises.reduce((total, ex) => total + bilanExercice(ex).charge, 0);
}

// -- Exercices --------------------------------------------------------------

// [{ id, name, measure, passages: [{ seance, sets, bilan }] }], du plus récent au plus ancien.
// Un passage = une séance : si l'exercice y apparaît deux fois, ses séries s'additionnent.
// seances : les plus récentes en premier.
function regrouperParExercice(seances) {
  const exercices = new Map();
  for (const seance of seances) {
    for (const { exercises, sets } of seance.session_exercises) {
      if (!exercices.has(exercises.id)) exercices.set(exercises.id, { ...exercises, passages: [] });
      const { passages } = exercices.get(exercises.id);
      if (passages.at(-1)?.seance !== seance) passages.push({ seance, sets: [] });
      passages.at(-1).sets.push(...sets);
    }
  }
  for (const { passages } of exercices.values()) {
    for (const passage of passages) passage.bilan = bilanExercice(passage);
  }
  const derniere = (exercice) => exercice.passages[0].seance.date;
  return [...exercices.values()].sort((a, b) =>
    comparer(derniere(b), derniere(a)) || a.name.localeCompare(b.name, 'fr'));
}

const avecSeries = (passage) => passage.sets.length > 0;

// Points du nuage : [{ quantite, charge, moyenne, niveau, passages }], de gauche à droite.
// Les séances aux mêmes totaux partagent un point. niveau : 1 (charge faible) à 4 (forte).
function pointsNuage(passages) {
  const points = new Map();
  for (const passage of passages.filter(avecSeries)) {
    const { quantite, charge, moyenne } = passage.bilan;
    const cle = `${quantite} ${charge.toFixed(6)}`;
    if (!points.has(cle)) points.set(cle, { quantite, charge, moyenne, passages: [] });
    points.get(cle).passages.push(passage);
  }
  const liste = [...points.values()].sort((a, b) => a.quantite - b.quantite || a.charge - b.charge);
  const [min, max] = etendue(liste.map((point) => point.moyenne));
  for (const point of liste) point.niveau = niveauCharge(point.moyenne, min, max);
  return liste;
}

function etendue(nombres) {
  return [Math.min(...nombres), Math.max(...nombres)];
}

// Écart entre min et max coupé en 4 parts égales.
const PRECISION = 1e-9; // Pour les arrondis des nombres à virgule.
function niveauCharge(moyenne, min, max) {
  if (max - min < PRECISION) return max > 0 ? 4 : 1;
  return Math.min(4, 1 + Math.floor(((moyenne - min) / (max - min)) * 4 + PRECISION));
}

// -- Graduations ------------------------------------------------------------

// Plus petit pas rond (1, 2, 2,5, 5, 10…) au moins égal à minimum. entier : pas de demi-rep.
function pasRond(minimum, entier) {
  if (entier && minimum <= 1) return 1;
  const puissance = 10 ** Math.floor(Math.log10(minimum));
  const multiple = [1, 2, 2.5, 5, 10].find((m) =>
    m * puissance >= minimum - PRECISION && !(entier && !Number.isInteger(m * puissance)));
  return multiple * puissance;
}

// Graduations rondes qui entourent les valeurs, jamais négatives.
function graduations(min, max, entier) {
  if (max === 0) return [0];
  if (max - min < PRECISION) {
    const marge = Math.max(1, max * 0.1);
    min -= marge;
    max += marge;
  }
  min = Math.max(0, min);
  const pas = pasRond((max - min) / 4, entier);
  const premiere = Math.floor(min / pas + PRECISION);
  const derniere = Math.ceil(max / pas - PRECISION);
  return Array.from({ length: derniere - premiere + 1 }, (_, i) => nettoyer((premiere + i) * pas));
}

// 0 et trois graduations : deux axes ainsi gradués ont leurs repères à la même hauteur.
function graduationsDepuisZero(max, entier) {
  const pas = pasRond((max || 1) / 3, entier);
  return [0, 1, 2, 3].map((i) => nettoyer(i * pas));
}

// 0,30000000000000004 → 0,3
function nettoyer(nombre) {
  return Number(nombre.toPrecision(12));
}

// -- Semaines ---------------------------------------------------------------

function jourActuel() {
  return ecrireJour(new Date());
}

// Compte en jours de calendrier, pas en heures : juste aussi aux changements d'heure.
function ajouterJours(jour, nombre) {
  const date = lireJour(jour);
  date.setDate(date.getDate() + nombre);
  return ecrireJour(date);
}

function lundiDe(jour) {
  return ajouterJours(jour, -((lireJour(jour).getDay() + 6) % 7));
}

// Les dernières semaines, celle d'aujourd'hui comprise, la plus ancienne en premier.
// Une semaine = ses 7 jours, du lundi au dimanche : ['2026-12-21', …, '2026-12-27']
function dernieresSemaines(nombre, aujourdhui = jourActuel()) {
  const lundi = lundiDe(aujourdhui);
  return Array.from({ length: nombre }, (_, i) =>
    Array.from({ length: 7 }, (_, j) => ajouterJours(lundi, (i - nombre + 1) * 7 + j)));
}

// Totaux d'un exercice par semaine et par jour :
// [{ lundi, seances, quantite, charge, jours: [{ jour, seances, quantite, charge }] }]
function bilanSemaines(passages, semaines) {
  const additionner = (elements) => ({
    seances: elements.reduce((total, e) => total + e.seances, 0),
    quantite: elements.reduce((total, e) => total + e.quantite, 0),
    charge: elements.reduce((total, e) => total + e.charge, 0),
  });
  return semaines.map((semaine) => {
    const jours = semaine.map((jour) => ({
      jour,
      ...additionner(passages
        .filter((passage) => avecSeries(passage) && passage.seance.date === jour)
        .map((passage) => ({ seances: 1, ...passage.bilan }))),
    }));
    return { lundi: semaine[0], jours, ...additionner(jours) };
  });
}

// -- Séries, supersets et EMOM ----------------------------------------------

// Réunit les séries identiques qui se suivent : [{ serie, rangs: [0, 1, 2] }, …]
function regrouperSeries(series) {
  const groupes = [];
  series.forEach((serie, rang) => {
    const dernier = groupes.at(-1);
    if (dernier
        && quantiteSerie(dernier.serie) === quantiteSerie(serie)
        && dernier.serie.weight_kg === serie.weight_kg) {
      dernier.rangs.push(rang);
    } else {
      groupes.push({ serie, rangs: [rang] });
    }
  });
  return groupes;
}

// Réunit les exercices d'un même superset : [[ex], [ex, ex], …], à la place du premier d'entre eux.
function regrouperSupersets(exercices) {
  const blocs = [];
  const parGroupe = new Map();
  for (const exercice of exercices) {
    const groupe = exercice.superset_group;
    if (groupe !== null && parGroupe.has(groupe)) {
      parGroupe.get(groupe).push(exercice);
      continue;
    }
    const bloc = [exercice];
    blocs.push(bloc);
    if (groupe !== null) parGroupe.set(groupe, bloc);
  }
  return blocs;
}

// Minutes de chaque série, pour les exercices d'un même EMOM (1 série = 1 minute).
// Un superset alterne : le premier exercice à la minute 1, le deuxième à la minute 2, etc.
function minutesEmom(exercices) {
  const minutes = exercices.map(() => []);
  const tours = Math.max(0, ...exercices.map((ex) => ex.sets.length));
  let minute = 0;
  for (let tour = 0; tour < tours; tour++) {
    exercices.forEach((ex, i) => {
      if (tour < ex.sets.length) minutes[i].push(++minute);
    });
  }
  return minutes;
}

// -- Textes -----------------------------------------------------------------

const FORMAT_NOMBRE = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

function formatNombre(nombre) {
  return FORMAT_NOMBRE.format(nombre);
}

// « 1 série », « 2 séries ». En français, le pluriel commence à 2.
function compter(nombre, mot) {
  return `${formatNombre(nombre)} ${mot}${nombre >= 2 ? 's' : ''}`;
}

function formatKg(kg) {
  return `${formatNombre(kg)} kg`;
}

function formatPoids(kg) {
  return kg > 0 ? formatKg(kg) : 'sans lest';
}

// mesure : 'reps' ou 'secondes', comme dans la base.
function formatQuantite(quantite, mesure) {
  return mesure === 'secondes' ? `${formatNombre(quantite)} s` : compter(quantite, 'rep');
}

// « 3 × 5 à 20 kg, 8 sans lest », « 3 × 40 s à 10 kg »
function resumerSeries(series, mesure) {
  return regrouperSeries(series).map(({ serie, rangs }) => {
    const nombre = rangs.length > 1 ? `${rangs.length} × ` : '';
    const quantite = formatNombre(quantiteSerie(serie)) + (mesure === 'secondes' ? ' s' : '');
    const poids = serie.weight_kg > 0 ? `à ${formatKg(serie.weight_kg)}` : 'sans lest';
    return `${nombre}${quantite} ${poids}`;
  }).join(', ');
}

// « 5 séries · 25 reps · 525 kg · 21 kg par rep »
function formatBilan(bilan, mesure) {
  const morceaux = [compter(bilan.series, 'série'), formatQuantite(bilan.quantite, mesure)];
  if (bilan.charge > 0) {
    morceaux.push(
      formatKg(bilan.charge),
      `${formatKg(bilan.moyenne)} par ${mesure === 'secondes' ? 'seconde' : 'rep'}`,
    );
  }
  return morceaux.join(' · ');
}

// « min 4 », « min 9 et 10 », « min 1 à 5 », « min 1, 3 et 5 »
function formatMinutes(minutes) {
  const premiere = minutes[0];
  const derniere = minutes.at(-1);
  if (minutes.length === 1) return `min ${premiere}`;
  if (minutes.length > 2 && derniere - premiere === minutes.length - 1) {
    return `min ${premiere} à ${derniere}`;
  }
  return `min ${minutes.slice(0, -1).join(', ')} et ${derniere}`;
}

// -- Dates ------------------------------------------------------------------

// '2026-12-21' est un jour sans heure. new Date('2026-12-21') le lirait à minuit UTC,
// donc la veille dans certains fuseaux : on le construit à midi, heure locale.
function lireJour(jour) {
  const [annee, mois, numero] = jour.split('-').map(Number);
  return new Date(annee, mois - 1, numero, 12);
}

function ecrireJour(date) {
  const deuxChiffres = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${deuxChiffres(date.getMonth() + 1)}-${deuxChiffres(date.getDate())}`;
}

// « 1 janvier » → « 1er janvier »
function ecrirePremier(texte) {
  return texte.replace(/(^|\s)1(?=\s)/, '$11er');
}

// « 21 déc. », toujours sans l'année.
function formatJourMois(jour) {
  return ecrirePremier(lireJour(jour).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }));
}

// « 21 déc. », ou « 21 déc. 2025 » si ce n'est pas l'année en cours.
function formatDateCourte(jour) {
  const date = lireJour(jour);
  const options = { day: 'numeric', month: 'short' };
  if (date.getFullYear() !== new Date().getFullYear()) options.year = 'numeric';
  return ecrirePremier(date.toLocaleDateString('fr-FR', options));
}

// « lundi 21 décembre 2026 »
function formatDateLongue(jour) {
  return ecrirePremier(lireJour(jour).toLocaleDateString('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }));
}
