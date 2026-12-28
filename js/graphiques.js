// Graphiques d'un exercice, en SVG. Les calculs sont dans calculs.js : ici, seulement le dessin.
const NOMBRE_SEMAINES = 12;

// { elements, arreter } : les graphiques à afficher, et de quoi cesser de suivre leur largeur.
function creerGraphiques(exercice) {
  const { passages, measure } = exercice;
  const elements = [];
  const observateurs = [];
  const ajouter = (options) => {
    const { bloc, observateur } = creerGraphique(options);
    elements.push(bloc);
    observateurs.push(observateur);
  };

  const points = pointsNuage(passages);
  if (points.length) ajouter(nuage(points, measure));

  const aujourdhui = jourActuel();
  const semaines = bilanSemaines(passages, dernieresSemaines(NOMBRE_SEMAINES, aujourdhui));
  if (semaines.some((semaine) => semaine.seances)) {
    ajouter(barres(semaines, measure));
    ajouter(calendrier(semaines, measure, aujourdhui));
  } else {
    elements.push(creer('p', 'graphique vide', `Rien sur les ${NOMBRE_SEMAINES} dernières semaines.`));
  }

  return {
    elements,
    arreter: () => observateurs.forEach((observateur) => observateur.disconnect()),
  };
}

// -- Outils de dessin -------------------------------------------------------

function creerSvg(balise, attributs = {}, texte) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', balise);
  for (const [nom, valeur] of Object.entries(attributs)) element.setAttribute(nom, valeur);
  if (texte !== undefined) element.textContent = texte;
  return element;
}

const ecrireSvg = (x, y, texte, ancre = 'start') =>
  creerSvg('text', { x, y, 'text-anchor': ancre }, texte);

const ligneSvg = (x1, x2, y) => creerSvg('line', { x1, x2, y1: y, y2: y });

// Place prise par les nombres d'un axe, à 12 px.
const largeurNombres = (nombres) =>
  Math.max(...nombres.map((nombre) => formatNombre(nombre).length)) * 8 + 12;

// Fonction qui place une valeur entre deux positions, d'après la première et la dernière graduation.
function creerEchelle(nombres, debut, fin) {
  const [min, max] = etendue(nombres);
  return (valeur) => debut + (max > min ? (valeur - min) / (max - min) : 0) * (fin - debut);
}

const nomQuantite = (mesure) => (mesure === 'secondes' ? 'Secondes' : 'Reps');

// morceaux : textes, ou { couleur } pour une pastille.
function creerLegende(...groupes) {
  const legende = creer('p', 'legende');
  for (const morceaux of groupes) {
    const groupe = creer('span');
    for (const morceau of morceaux) {
      if (typeof morceau === 'string') {
        groupe.append(creer('span', '', morceau));
      } else {
        const pastille = creer('span', 'pastille');
        pastille.style.background = `var(${morceau.couleur})`;
        groupe.append(pastille);
      }
    }
    legende.append(groupe);
  }
  return legende;
}

// -- Cadre commun : largeur, survol, clavier, toucher et bulle ----------------

let masquerBulleOuverte = null; // Une seule bulle à la fois.

document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.dessin')) masquerBulleOuverte?.();
});

// dessiner(largeur) renvoie { svg, cibles }. Une cible est ce qu'on peut viser :
// { zone: [x, y, largeur, hauteur], marques: [éléments qui ressortent], titre, lignes: [[nom, valeur]] }
function creerGraphique({ nom, legende, dessiner }) {
  const bloc = creer('section', 'graphique');
  const dessin = creer('div', 'dessin');
  const bulle = creer('div', 'bulle');
  dessin.tabIndex = 0;
  dessin.setAttribute('role', 'group');
  dessin.setAttribute('aria-label', `${nom}. Flèches pour parcourir les valeurs.`);
  bulle.setAttribute('role', 'status');
  bloc.append(legende, dessin);

  let svg = null;
  let cibles = [];
  let visee = null;
  let largeur = 0;

  function masquer() {
    if (!visee) return;
    for (const marque of visee.marques) marque.classList.remove('vise');
    svg.classList.remove('survol');
    bulle.replaceChildren();
    visee = null;
    masquerBulleOuverte = null;
  }

  function viser(cible) {
    if (cible === visee) return;
    masquerBulleOuverte?.();
    if (!cible) return;
    visee = cible;
    masquerBulleOuverte = masquer;
    svg.classList.add('survol');
    for (const marque of cible.marques) marque.classList.add('vise');

    const valeurs = creer('dl');
    for (const [terme, valeur] of cible.lignes) {
      valeurs.append(creer('dt', '', terme), creer('dd', '', valeur));
    }
    bulle.replaceChildren(creer('p', '', cible.titre), valeurs);
    placerBulle(cible.zone);
  }

  // Au-dessus de la cible, sinon en dessous ; toujours dans la partie visible du panneau.
  function placerBulle([x, y, l, h]) {
    bulle.style.left = '0';
    bulle.style.top = '0';
    const cadre = dessin.getBoundingClientRect();
    const visible = blocPanneau.getBoundingClientRect();
    const { width, height } = bulle.getBoundingClientRect();
    const borner = (valeur, min, max) => Math.max(min, Math.min(valeur, max));
    const haut = visible.top - cadre.top + 4;
    const bas = visible.bottom - cadre.top - height - 4;
    const auDessus = y - height - 4;
    bulle.style.left = `${borner(x + l / 2 - width / 2, 0, cadre.width - width)}px`;
    bulle.style.top = `${borner(auDessus >= haut ? auDessus : y + h + 4, haut, bas)}px`;
  }

  // La cible sous le pointeur ; si plusieurs se chevauchent, la plus proche.
  function cibleSous(e) {
    const cadre = dessin.getBoundingClientRect();
    const px = e.clientX - cadre.left;
    const py = e.clientY - cadre.top;
    const distance = ({ zone: [x, y, l, h] }) => Math.hypot(px - x - l / 2, py - y - h / 2);
    return cibles
      .filter(({ zone: [x, y, l, h] }) => px >= x && px <= x + l && py >= y && py <= y + h)
      .sort((a, b) => distance(a) - distance(b))[0] ?? null;
  }

  // Au toucher, seul l'appui compte : faire défiler le panneau n'ouvre rien.
  dessin.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch') viser(cibleSous(e));
  });
  dessin.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'touch') masquer();
  });
  dessin.addEventListener('click', (e) => viser(cibleSous(e)));

  dessin.addEventListener('focus', () => {
    if (dessin.matches(':focus-visible')) viser(cibles.at(-1));
  });
  dessin.addEventListener('blur', masquer);
  dessin.addEventListener('keydown', (e) => {
    const rang = visee ? cibles.indexOf(visee) : cibles.length;
    const nouveau = {
      ArrowLeft: rang - 1, ArrowUp: rang - 1, ArrowRight: rang + 1, ArrowDown: rang + 1,
      Home: 0, End: cibles.length - 1,
    }[e.key];
    if (nouveau === undefined || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    viser(cibles[Math.max(0, Math.min(nouveau, cibles.length - 1))]);
  });

  // Dessiné à la taille réelle, puis redessiné quand elle change : le texte n'est jamais étiré.
  const observateur = new ResizeObserver(([{ contentRect }]) => {
    const nouvelle = Math.floor(contentRect.width);
    if (!nouvelle || nouvelle === largeur) return;
    largeur = nouvelle;
    masquer();
    ({ svg, cibles } = dessiner(largeur));
    svg.setAttribute('aria-hidden', 'true');
    dessin.replaceChildren(svg, bulle);
  });
  observateur.observe(dessin);
  return { bloc, observateur };
}

// -- Nuage de points --------------------------------------------------------

function nuage(points, mesure) {
  const parUnite = mesure === 'secondes' ? 'par seconde' : 'par rep';
  const [min, max] = etendue(points.map((point) => point.moyenne));
  const niveaux = [...new Set([min, max].map((moyenne) => niveauCharge(moyenne, min, max)))];
  const couleurs = niveaux.length === 1
    ? [{ couleur: `--charge-${niveaux[0]}` }, formatKg(max)]
    : [formatKg(min), ...[1, 2, 3, 4].map((n) => ({ couleur: `--charge-${n}` })), formatKg(max)];

  return {
    nom: `Charge totale selon les ${nomQuantite(mesure).toLowerCase()}, un point par séance`,
    legende: creerLegende([`Charge moyenne ${parUnite}`], couleurs),
    dessiner: (largeur) => dessinerNuage(largeur, points, mesure, parUnite),
  };
}

function dessinerNuage(largeur, points, mesure, parUnite) {
  const reps = graduations(...etendue(points.map((point) => point.quantite)), true);
  const charges = graduations(...etendue(points.map((point) => point.charge)), false);
  const gauche = largeurNombres(charges);
  const [haut, bas, hauteur] = [30, 200, 240];
  const droite = largeur - 16;
  const placerX = creerEchelle(reps, gauche + 12, droite);
  const placerY = creerEchelle(charges, bas - 10, haut);

  const svg = creerSvg('svg', { width: largeur, height: hauteur });
  svg.append(ecrireSvg(0, 12, 'Charge totale (kg)'));
  for (const charge of charges) {
    svg.append(
      ligneSvg(gauche, largeur, placerY(charge)),
      ecrireSvg(gauche - 10, placerY(charge) + 4, formatNombre(charge), 'end'),
    );
  }
  for (const quantite of reps) {
    svg.append(ecrireSvg(placerX(quantite), bas + 14, formatNombre(quantite), 'middle'));
  }
  svg.append(ecrireSvg(largeur, hauteur - 6, nomQuantite(mesure), 'end'));

  const cibles = points.map((point) => {
    const x = placerX(point.quantite);
    const y = placerY(point.charge);
    const marque = creerSvg('circle', { class: 'marque', cx: x, cy: y, r: 5.5 });
    marque.style.fill = `var(--charge-${point.niveau})`;
    svg.append(marque);
    const dates = point.passages.map(({ seance }) => formatDateCourte(seance.date)).join(', ');
    return {
      zone: [x - 16, y - 16, 32, 32],
      marques: [marque],
      titre: point.passages.length > 1 ? `${compter(point.passages.length, 'séance')} : ${dates}` : dates,
      lignes: [
        ...lignesTotaux(point, mesure),
        ['Charge moyenne', `${formatKg(point.moyenne)} ${parUnite}`],
      ],
    };
  });
  return { svg, cibles };
}

function lignesTotaux({ quantite, charge }, mesure) {
  return [[nomQuantite(mesure), formatNombre(quantite)], ['Charge totale', formatKg(charge)]];
}

// -- Barres par semaine -----------------------------------------------------

function barres(semaines, mesure) {
  const avecCharge = semaines.some((semaine) => semaine.charge > 0);
  const groupes = [[{ couleur: '--barre-volume' }, nomQuantite(mesure)]];
  if (avecCharge) groupes.push([{ couleur: '--barre-charge' }, 'Charge totale (kg)']);
  return {
    nom: `${nomQuantite(mesure)} et charge totale par semaine`,
    legende: creerLegende(...groupes),
    dessiner: (largeur) => dessinerBarres(largeur, semaines, mesure, avecCharge),
  };
}

function dessinerBarres(largeur, semaines, mesure, avecCharge) {
  const volumes = graduationsDepuisZero(Math.max(...semaines.map((s) => s.quantite)), true);
  const charges = graduationsDepuisZero(Math.max(...semaines.map((s) => s.charge)), false);
  const gauche = largeurNombres(volumes);
  const droite = largeur - (avecCharge ? largeurNombres(charges) : 16);
  const [haut, bas, hauteur] = [10, 170, 194];
  const placerVolume = creerEchelle(volumes, bas, haut);
  const placerCharge = creerEchelle(charges, bas, haut);

  const svg = creerSvg('svg', { width: largeur, height: hauteur });
  const colonne = (droite - gauche) / semaines.length;
  const fonds = semaines.map((_, i) => creerSvg('rect', {
    class: 'colonne', x: gauche + i * colonne, y: haut, width: colonne, height: bas - haut,
  }));
  svg.append(...fonds);
  volumes.forEach((volume, i) => {
    const y = placerVolume(volume);
    svg.append(ligneSvg(gauche, droite, y), ecrireSvg(gauche - 10, y + 4, formatNombre(volume), 'end'));
    if (avecCharge) svg.append(ecrireSvg(droite + 10, y + 4, formatNombre(charges[i])));
  });

  const epaisseur = Math.min(14, (colonne - 6) / 2);
  const uneDateSur = Math.ceil(50 / colonne);
  const cibles = semaines.map((semaine, i) => {
    const centre = gauche + (i + 0.5) * colonne;
    const marques = [fonds[i]];
    if (semaine.quantite > 0) {
      const x = avecCharge ? centre - epaisseur - 1 : centre - epaisseur / 2;
      marques.push(barre(x, placerVolume(semaine.quantite), epaisseur, bas, '--barre-volume'));
    }
    if (semaine.charge > 0) {
      marques.push(barre(centre + 1, placerCharge(semaine.charge), epaisseur, bas, '--barre-charge'));
    }
    svg.append(...marques.slice(1));
    // On compte depuis la fin : la semaine en cours a toujours sa date.
    if ((semaines.length - 1 - i) % uneDateSur === 0) {
      svg.append(ecrireSvg(centre, hauteur - 6, formatJourMois(semaine.lundi), 'middle'));
    }
    return {
      zone: [gauche + i * colonne, 0, colonne, hauteur],
      marques,
      titre: `Semaine du ${formatJourMois(semaine.lundi)}`,
      lignes: lignesTotaux(semaine, mesure),
    };
  });
  return { svg, cibles };
}

// Posée sur l'axe, arrondie en haut seulement.
function barre(x, y, epaisseur, bas, couleur) {
  const sommet = Math.min(y, bas - 1); // Une valeur minuscule reste visible.
  const r = Math.min(3, epaisseur / 2, bas - sommet);
  const marque = creerSvg('path', {
    class: 'marque',
    d: `M${x},${bas}V${sommet + r}q0,${-r} ${r},${-r}h${epaisseur - 2 * r}q${r},0 ${r},${r}V${bas}Z`,
  });
  marque.style.fill = `var(${couleur})`;
  return marque;
}

// -- Calendrier -------------------------------------------------------------

function calendrier(semaines, mesure, aujourdhui) {
  return {
    nom: 'Jours où l’exercice a été fait',
    legende: creerLegende([{ couleur: '--seance-faite' }, 'Jour avec cet exercice']),
    dessiner: (largeur) => dessinerCalendrier(largeur, semaines, mesure, aujourdhui),
  };
}

function dessinerCalendrier(largeur, semaines, mesure, aujourdhui) {
  const [gauche, haut, ligne] = [64, 22, 22];
  const colonne = Math.min(40, (largeur - gauche) / 7);
  const hauteur = haut + semaines.length * ligne;
  const centreX = (j) => gauche + (j + 0.5) * colonne;

  const svg = creerSvg('svg', { width: largeur, height: hauteur });
  svg.append(...[...'LMMJVSD'].map((lettre, j) => ecrireSvg(centreX(j), 12, lettre, 'middle')));

  const cibles = [];
  semaines.forEach((semaine, i) => {
    const y = haut + (i + 0.5) * ligne;
    svg.append(ecrireSvg(0, y + 4, formatJourMois(semaine.lundi)));
    semaine.jours.forEach((jour, j) => {
      if (jour.jour > aujourdhui) return;
      const point = creerSvg('circle', {
        class: jour.seances ? 'marque jour-fait' : 'jour', cx: centreX(j), cy: y, r: 5.5,
      });
      svg.append(point);
      if (!jour.seances) return;
      const date = formatJourMois(jour.jour);
      cibles.push({
        zone: [centreX(j) - colonne / 2, y - ligne / 2, colonne, ligne],
        marques: [point],
        titre: jour.seances > 1 ? `${date} · ${compter(jour.seances, 'séance')}` : date,
        lignes: lignesTotaux(jour, mesure),
      });
    });
  });
  return { svg, cibles };
}
