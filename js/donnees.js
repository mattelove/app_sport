// Lecture des données, depuis la base ou depuis la démo. Lecture seule.
const COLONNES_SEANCE = `
  id, created_at, date, name, status, note, planned_session_id,
  session_exercises (
    id, position, format, superset_group, note,
    exercises (id, name, measure),
    sets (id, position, reps, seconds, weight_kg)
  )`;

const DELAI_MAX = 15000;

const parPosition = (a, b) => a.position - b.position;
const comparer = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// Séances faites avec tout leur détail, les plus récentes en premier.
// client vaut null en mode démo. En cas d'échec, lance l'erreur de Supabase.
async function lireSeancesFaites(client) {
  let seances;
  if (MODE_DEMO) {
    seances = creerSeancesDemo();
  } else {
    const { data, error, status } = await client
      .from('sessions')
      .select(COLONNES_SEANCE)
      .eq('status', 'faite')
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .retry(false) // Pas de nouvel essai automatique : le bouton « Réessayer » s'affiche tout de suite.
      .abortSignal(AbortSignal.timeout(DELAI_MAX));
    // Statut 0 : aucune réponse du serveur.
    if (error) throw Object.assign(new Error(error.message), { injoignable: !status });
    seances = data;
  }

  for (const seance of seances) {
    seance.session_exercises.sort(parPosition);
    for (const exercice of seance.session_exercises) exercice.sets.sort(parPosition);
  }
  return seances
    .filter((seance) => seance.status === 'faite')
    .sort((a, b) => comparer(b.date, a.date) || comparer(b.created_at, a.created_at));
}
