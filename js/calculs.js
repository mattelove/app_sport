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

// « 1 janvier » → « 1er janvier »
function ecrirePremier(texte) {
  return texte.replace(/(^|\s)1(?=\s)/, '$11er');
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
