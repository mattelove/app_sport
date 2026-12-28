// Lecture des données, depuis la base ou depuis la démo, et partage entre les pages. Lecture seule.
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

// -- Partage entre les pages ------------------------------------------------
// Une seule lecture par connexion, donnée à toutes les pages branchées.

const pagesBranchees = [];
let clientSeances = null;
let chargementSeances = 0; // Numéro du dernier chargement : une réponse plus ancienne est ignorée.

// creerLignes : reçoit les séances faites et renvoie les lignes de la liste de cette page.
function brancherPage(idSection, texteVide, creerLignes) {
  const section = document.getElementById(idSection);
  pagesBranchees.push({
    etat: section.querySelector('.etat'),
    echec: section.querySelector('.echec'),
    texteEchec: section.querySelector('.echec .erreur'),
    liste: section.querySelector('.seances'),
    texteVide,
    creerLignes,
  });
  section.querySelector('.reessayer').addEventListener('click', () => chargerSeances(clientSeances));
}

async function chargerSeances(client) {
  viderSeances();
  clientSeances = client;
  const numero = chargementSeances;
  for (const page of pagesBranchees) page.etat.textContent = 'Chargement…';
  try {
    const seances = await lireSeancesFaites(client);
    if (numero !== chargementSeances) return;
    for (const page of pagesBranchees) {
      const lignes = page.creerLignes(seances);
      page.etat.textContent = lignes.length ? '' : page.texteVide;
      page.liste.replaceChildren(...lignes);
    }
  } catch (error) {
    if (numero !== chargementSeances) return;
    console.warn('Chargement des séances impossible :', error.message);
    for (const page of pagesBranchees) {
      page.etat.textContent = '';
      page.texteEchec.textContent = error.injoignable
        ? SERVEUR_INJOIGNABLE
        : 'Impossible de charger les séances pour le moment.';
      page.echec.hidden = false;
    }
  }
}

// Efface tout, à l'écran comme en mémoire (les séances ne sont gardées que par les lignes et le panneau).
function viderSeances() {
  chargementSeances++;
  clientSeances = null;
  fermerPanneau();
  for (const page of pagesBranchees) {
    page.liste.replaceChildren();
    page.etat.textContent = '';
    page.texteEchec.textContent = '';
    page.echec.hidden = true;
  }
}
