// Connexion et déconnexion. Affiche soit le formulaire, soit l'app, jamais les deux.
const CLE_SESSION = 'app_sport-session';
const SERVEUR_INJOIGNABLE = 'Serveur injoignable. Vérifiez la connexion internet, puis réessayez.';

const blocConnexion = document.getElementById('connexion');
const blocApp = document.getElementById('app');
const champEmail = document.getElementById('email');
const champMotDePasse = document.getElementById('mot-de-passe');
const boutonConnexion = document.getElementById('se-connecter');
const erreur = document.getElementById('erreur');

function afficher(session) {
  blocApp.hidden = !session;
  blocConnexion.hidden = Boolean(session);
  if (session) erreur.textContent = '';
}

function messageErreur(error) {
  if (error.code === 'invalid_credentials') return 'E-mail ou mot de passe incorrect.';
  if (error.name === 'AuthRetryableFetchError') return SERVEUR_INJOIGNABLE;
  if (error.status === 429) return 'Trop d’essais. Patientez un peu, puis réessayez.';
  return 'Connexion impossible pour le moment. Réessayez plus tard.';
}

// Les séances se chargent une fois par connexion, et s'effacent à la déconnexion.
// Supabase prévient aussi au renouvellement de session et au retour sur l'onglet : même utilisateur, rien à faire.
let utilisateur = null;

function suivreUtilisateur(client, session) {
  const nouveau = session?.user.id ?? null;
  if (nouveau === utilisateur) return;
  utilisateur = nouveau;
  viderSeances();
  // Hors de onAuthStateChange : un appel à Supabase à l'intérieur peut bloquer la connexion.
  if (nouveau) {
    setTimeout(() => {
      if (utilisateur === nouveau) chargerSeances(client);
    });
  }
}

function demarrerDemo() {
  const mention = document.createElement('span');
  mention.className = 'demo';
  mention.textContent = 'Démo';
  document.getElementById('se-deconnecter').replaceWith(mention);
  blocApp.hidden = false;
  chargerSeances(null);
}

function demarrer() {
  const client = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { storageKey: CLE_SESSION },
  });

  // Appelé au chargement, puis à chaque connexion ou déconnexion, même depuis un autre onglet.
  client.auth.onAuthStateChange((evenement, session) => {
    afficher(session);
    suivreUtilisateur(client, session);
  });

  // Session à renouveler mais serveur muet : on le dit, plutôt que de laisser l'écran blanc.
  setTimeout(() => {
    if (!blocApp.hidden || !blocConnexion.hidden) return;
    afficher(null);
    erreur.textContent = SERVEUR_INJOIGNABLE;
  }, 5000);

  document.getElementById('form-connexion').addEventListener('submit', async (e) => {
    e.preventDefault();
    erreur.textContent = '';
    boutonConnexion.disabled = true;
    const { error } = await client.auth.signInWithPassword({
      email: champEmail.value.trim(),
      password: champMotDePasse.value,
    });
    boutonConnexion.disabled = false;
    if (error) {
      erreur.textContent = messageErreur(error);
      return;
    }
    champMotDePasse.value = '';
    allerAccueil();
  });

  document.getElementById('se-deconnecter').addEventListener('click', async () => {
    const { error } = await client.auth.signOut({ scope: 'local' });
    if (error) {
      // Serveur injoignable : on oublie quand même la session sur cet appareil.
      localStorage.removeItem(CLE_SESSION);
      location.reload();
    }
  });
}

if (MODE_DEMO) {
  demarrerDemo();
} else if (window.supabase) {
  demarrer();
} else {
  // La bibliothèque n'a pas pu être chargée.
  document.getElementById('form-connexion').addEventListener('submit', (e) => {
    e.preventDefault();
    location.reload();
  });
  afficher(null);
  erreur.textContent = SERVEUR_INJOIGNABLE;
}
