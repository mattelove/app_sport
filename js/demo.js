// Mode démo (?demo=1) : séances inventées, de la même forme que celles de la base.
const MODE_DEMO = new URLSearchParams(location.search).get('demo') === '1';

function creerSeancesDemo() {
  let numero = 0;
  const id = () => `demo-${++numero}`;

  const catalogue = {};
  const exercice = (name, measure = 'reps') => (catalogue[name] ??= { id: id(), name, measure });
  const traction = exercice('Traction');
  const dips = exercice('Dips');
  const pompes = exercice('Pompes');
  const squat = exercice('Squat');
  const rowing = exercice('Rowing');
  const gainage = exercice('Gainage', 'secondes');
  const suspension = exercice('Suspension à la barre', 'secondes');
  const curl = exercice('Curl');
  const fentes = exercice('Fentes');

  // blocs : [nombre de séries, reps ou secondes, poids]
  const faire = (exercises, blocs, options = {}) => ({
    exercises,
    format: options.format ?? 'classique',
    superset_group: options.superset ?? null,
    note: options.note ?? null,
    series: blocs.flatMap(([nombre, quantite, poids = 0]) =>
      Array.from({ length: nombre }, () => ({
        reps: exercises.measure === 'reps' ? quantite : null,
        seconds: exercises.measure === 'secondes' ? quantite : null,
        weight_kg: poids,
      }))),
  });

  const jourIlYA = (jours) => ajouterJours(jourActuel(), -jours);

  const seance = (jours, name, exercices, options = {}) => {
    const date = jourIlYA(jours);
    return {
      id: id(),
      created_at: `${date}T${options.heure ?? '18:00'}:00+00:00`,
      date,
      name,
      status: options.status ?? 'faite',
      note: options.note ?? null,
      planned_session_id: options.prevue ?? null,
      session_exercises: exercices.map(({ series, ...reste }, i) => ({
        id: id(),
        position: i + 1,
        ...reste,
        sets: series.map((serie, j) => ({ id: id(), position: j + 1, ...serie })),
      })),
    };
  };

  const emom = { format: 'emom' };
  const prevue = seance(9, 'Haut du corps', [
    faire(traction, [[5, 5, 15]]),
    faire(dips, [[4, 8, 15]]),
  ], { status: 'prevue', heure: '08:00' });

  return [
    // Prévues : jamais dans la liste des séances faites.
    seance(0, 'Séance à venir', [], { status: 'prevue' }),
    prevue,

    seance(2, 'EMOM traction', [
      faire(traction, [[5, 5, 10], [3, 5, 8], [2, 5]], emom),
    ], { note: 'Lest réduit deux fois pour tenir les 5 reps.' }),
    seance(5, 'EMOM en superset', [
      faire(traction, [[3, 4, 12.5], [2, 4, 10]], { ...emom, superset: 1 }),
      faire(dips, [[5, 8, 10]], { ...emom, superset: 1, note: 'Rythme facile à tenir.' }),
      faire(gainage, [[3, 40]]),
    ]),
    seance(9, 'Haut du corps', [
      faire(traction, [[3, 5, 15], [2, 4, 15]]),
      faire(dips, [[4, 8, 15]]),
    ], { prevue: prevue.id }),
    seance(9, 'Gainage du soir', [
      faire(gainage, [[2, 60], [1, 45]]),
    ], { heure: '20:00' }),
    seance(14, 'Superset haut du corps', [
      faire(squat, [[4, 6, 60]]),
      faire(rowing, [[4, 10, 40]], { superset: 1 }),
      faire(pompes, [[3, 15], [1, 12]], { superset: 1 }),
      faire(suspension, [[2, 30, 10], [1, 20, 10]]),
    ]),
    seance(20, 'Sans matériel', [
      faire(pompes, [[4, 15]]),
      faire(traction, [[3, 8], [1, 6]]),
      faire(gainage, [[3, 40]]),
    ], {
      note: 'Séance faite dehors, sans aucun lest. Le sol était humide et la barre glissait un peu, '
        + 'donc les tractions ont été plus lentes que d’habitude. Repos de deux minutes entre les '
        + 'séries, puis trois minutes avant le gainage.\nÀ refaire par temps sec pour comparer.',
    }),
    seance(27, 'Force', [
      faire(traction, [[5, 5, 12.5]], {
        note: 'Bonne amplitude sur les trois premières séries. Sur les deux dernières, le menton '
          + 'passe tout juste la barre : garder ce poids une semaine de plus avant de monter.',
      }),
      faire(squat, [[4, 6, 57.5]]),
      faire(gainage, [[1, 120]]),
    ]),
    seance(34, 'Haut du corps', [
      faire(traction, [[4, 5, 12.5], [1, 3, 12.5]]),
      faire(dips, [[4, 8, 12.5]]),
    ]),
    seance(41, 'Jambes et dos', [
      faire(squat, [[4, 6, 55]]),
      faire(rowing, [[4, 10, 37.5]]),
    ]),
    seance(49, 'Haut du corps', [
      faire(traction, [[5, 5, 10]]),
      faire(dips, [[4, 8, 10]]),
      faire(suspension, [[3, 30, 5]]),
    ]),
    seance(57, 'Force', [
      faire(traction, [[1, 5, 5], [1, 5, 7.5], [3, 5, 10]]),
      faire(squat, [[4, 6, 50]]),
    ]),
    seance(66, 'Haut du corps', [
      faire(traction, [[5, 5, 7.5]]),
      faire(dips, [[4, 8, 7.5]]),
      faire(gainage, [[3, 35]]),
    ]),
    seance(75, 'Jambes et dos', [
      faire(squat, [[4, 6, 45]]),
      faire(rowing, [[4, 10, 35]]),
    ]),
    seance(82, 'Reprise', [
      faire(traction, [[5, 5, 5]]),
      faire(dips, [[4, 8, 5]]),
    ]),

    // Curl : deux fois dans la même séance, puis deux séances aux totaux identiques.
    seance(12, 'Bras', [
      faire(curl, [[3, 10, 12]]),
      faire(curl, [[2, 12, 8]], { note: 'Pour finir, plus léger.' }),
    ]),
    seance(23, 'Bras', [faire(curl, [[3, 10, 10]])]),
    seance(37, 'Bras', [faire(curl, [[3, 10, 10]])]),
    // Fentes : une seule fois, hors des 12 dernières semaines.
    seance(100, 'Jambes', [faire(fentes, [[3, 12, 16]])]),
  ];
}
