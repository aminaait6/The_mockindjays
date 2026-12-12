/**
 * The French copy: the reference bundle.
 *
 * `Copy` is derived from this object, and `en.ts` is typed against it, so a
 * key added here and forgotten there fails the build rather than falling back
 * silently to French at runtime.
 *
 * Read src/lib/texts.ts for how a page gets at this.
 */

import type {
  BatchStatus,
  CollectionStatus,
  CropStage,
  DisposalMethod,
  Irrigation,
  ListingStatus,
  OfferStatus,
  OrderStatus,
  ProductClass,
  UserRole,
} from "../api-types";

/**
 * The product's identity, declared once.
 *
 * `name` is the wordmark drawn into public/logo.png, so the mark and the text
 * beside it say the same thing. Every string that names the product
 * interpolates it rather than spelling it out: renaming the product is this
 * one line, and nothing else.
 */
const NAME = "WasteToWorth";

const brand = {
  name: NAME,
  tagline: "Des déchets agricoles à la richesse agricole",
  loop: "déchet → ressource → valeur → croissance",
  /** The page's meta description, read by search engines and link previews. */
  description: `${NAME} relie les agriculteurs, les entreprises de transformation et les acheteurs de fertilisants en Algérie.`,
};

// --------------------------------------------------------------------------
// Enumerated values (SRS 10.1) — the only place they are put into words
// --------------------------------------------------------------------------
const roleLabels: Record<UserRole, string> = {
  farmer: "Agriculteur",
  company: "Entreprise de transformation",
  admin: "Administrateur",
};

const roleShort: Record<UserRole, string> = {
  farmer: "Agriculteur",
  company: "Entreprise",
  admin: "Admin",
};

const listingStatusLabels: Record<ListingStatus, string> = {
  open: "Ouverte",
  reserved: "Réservée",
  collected: "Collectée",
  closed: "Fermée",
};

const offerStatusLabels: Record<OfferStatus, string> = {
  pending: "En attente",
  accepted: "Acceptée",
  rejected: "Refusée",
  withdrawn: "Retirée",
};

const collectionStatusLabels: Record<CollectionStatus, string> = {
  pending: "À planifier",
  scheduled: "Planifiée",
  collected: "Collectée",
};

const batchStatusLabels: Record<BatchStatus, string> = {
  planned: "Planifié",
  in_progress: "En cours",
  completed: "Terminé",
};

const productClassLabels: Record<ProductClass, string> = {
  compost: "Compost",
  amendment: "Amendement",
  fertilizer: "Fertilisant",
};

const orderStatusLabels: Record<OrderStatus, string> = {
  placed: "Passée",
  confirmed: "Confirmée",
  delivered: "Livrée",
  cancelled: "Annulée",
};

const disposalLabels: Record<DisposalMethod, string> = {
  burned: "Brûlé",
  dumped: "Jeté en décharge",
  spread: "Épandu au champ",
  other: "Autre",
  unknown: "Je ne sais pas",
};

/** Under each disposal option: whether it counts as waste diverted. */
const disposalHelp: Record<DisposalMethod, string> = {
  burned: "Compté comme détourné",
  dumped: "Compté comme détourné",
  spread: "Déjà valorisé",
  other: "Non compté",
  unknown: "Non compté",
};

const stageLabels: Record<CropStage, string> = {
  planting: "Plantation",
  vegetative: "Croissance végétative",
  flowering: "Floraison",
  fruiting: "Fructification",
  post_harvest: "Après récolte",
};

const irrigationLabels: Record<Irrigation, string> = {
  drip: "Goutte à goutte",
  sprinkler: "Aspersion",
  flood: "Gravitaire",
  rainfed: "Pluvial",
};

/** Process types the planner knows. Only composting has seeded target ranges. */
const processTypeLabels: Record<string, string> = {
  composting: "Compostage",
  vermicomposting: "Lombricompostage",
  drying: "Séchage",
};

const breakdownLabels: Record<string, string> = {
  type: "Type de matière",
  quantity: "Quantité",
  distance: "Distance",
  timing: "Disponibilité",
};

// --------------------------------------------------------------------------
// The five notices the product owes the user (SRS 1.2, 6 and 13)
//
// One line each, no rule numbers: a rule reference means nothing to a farmer.
// --------------------------------------------------------------------------
const notices = {
  ai: "Suggestion à vérifier",
  indicative: "Indicatif",
  estimates: "Estimations indicatives",
  noDose: "Aucune dose : suivez l'étiquette",
  labRequired: "Analyse de laboratoire requise",
  labVerified: "Composition vérifiée",
  labPending: "En attente de vérification",
};

// --------------------------------------------------------------------------
// Public site
// --------------------------------------------------------------------------
const site = {
  nav: {
    home: "Accueil",
    howItWorks: "Comment ça marche",
    about: "À propos",
    login: "Connexion",
    register: "Commencer",
    dashboard: "Mon espace",
    openMenu: "Ouvrir le menu",
    language: "Langue",
  },
  hero: {
    eyebrow: "Agritech circulaire algérienne",
    title: "Transformer les déchets agricoles en nouvelles opportunités",
    primary: "Commencer",
    secondary: "Comment ça marche",
  },
  /**
   * The search card over the hero. It is a teaser, not a search: the public
   * site carries no catalogue, so submitting it opens the sign-up, or the
   * visitor's own dashboard, where the real search lives.
   */
  search: {
    wasteTab: "Déchets agricoles",
    fertTab: "Fertilisants",
    wastePlaceholder: "Palmes de dattier, grignons d'olive, fumier...",
    fertPlaceholder: "Compost, amendement, fertilisant...",
    wilaya: "Wilaya",
    wilayaAll: "Toutes les wilayas",
    submit: "Rechercher",
  },
  loop: {
    eyebrow: "Le circuit",
    title: "Un cycle, trois acteurs",
    steps: [
      { title: "L'agriculteur vend ses résidus" },
      { title: "L'entreprise transforme la matière" },
      { title: "L'agriculteur achète local" },
    ],
  },
  roles: {
    eyebrow: "Deux rôles",
    title: "Où vous situez-vous ?",
    cta: "Commencer",
    items: [
      { role: "farmer" as UserRole, title: "Agriculteur" },
      { role: "company" as UserRole, title: "Entreprise" },
    ],
  },
  /**
   * The two showcases. Every card is marked "Aperçu" and carries no name, no
   * price and no identifier: these are illustrations of what the platform
   * holds, not listings. The real ones live behind the sign-in.
   */
  preview: "Aperçu",
  previewCta: `Voir sur ${NAME}`,
  waste: {
    title: "Déchets agricoles",
    cta: "Voir toutes les annonces",
    supplierLabel: "Fournisseur",
    items: [
      {
        category: "Palmes de dattier",
        title: "Palmes sèches de taille",
        wilaya: "Biskra",
        quantityKg: 4000,
        supplier: "Exploitation phoenicicole",
      },
      {
        category: "Grignons d'olive",
        title: "Grignons de trituration",
        wilaya: "Béjaïa",
        quantityKg: 6000,
        supplier: "Huilerie coopérative",
      },
      {
        category: "Fumier bovin",
        title: "Fumier d'étable composté",
        wilaya: "Sétif",
        quantityKg: 4500,
        supplier: "Élevage laitier",
      },
      {
        category: "Paille de blé",
        title: "Bottes de paille de blé",
        wilaya: "Tiaret",
        quantityKg: 7000,
        supplier: "Exploitation céréalière",
      },
    ],
  },
  fertilizers: {
    title: "Fertilisants locaux",
    cta: "Voir tout le catalogue",
    classLabel: "Classe",
    items: [
      {
        category: "Compost",
        title: "Compost de palmes de dattier",
        wilaya: "Biskra",
        quantityKg: 20000,
        producer: "Entreprise de compostage",
      },
      {
        category: "Amendement",
        title: "Amendement aux grignons d'olive",
        wilaya: "Béjaïa",
        quantityKg: 12000,
        producer: "Unité de valorisation",
      },
      {
        category: "Fertilisant",
        title: "Mélange organo-minéral",
        wilaya: "Sétif",
        quantityKg: 8000,
        producer: "Unité de mélange",
      },
    ],
  },
  /**
   * The impact band. Real totals when GET /impact/national returns any (it
   * anonymises and hides small wilayas, rule 13.12); otherwise the pilot's
   * targets, labelled as targets. A target is never shown as an achievement.
   */
  impact: {
    eyebrow: "Notre impact",
    title: "Notre impact environnemental",
    realLabel: "Chiffres de la plateforme",
    pilotLabel: "Objectifs du pilote",
    loading: "Chargement...",
    real: {
      valorised: "Déchets valorisés",
      diverted: "Déchets détournés du brûlage",
      wilayas: "Wilayas actives",
      categories: "Catégories valorisées",
    },
    pilot: [
      { value: "12 400 t", label: "Déchets agricoles à valoriser" },
      { value: "7 800 t", label: "Fertilisants à produire" },
      { value: "2 350", label: "Agriculteurs à raccorder" },
      { value: "15", label: "Wilayas couvertes" },
    ],
  },
  cta: {
    title: "Construisons une agriculture plus circulaire",
    button: `Rejoindre ${NAME}`,
  },
  footer: {
    legal: `${NAME} : prototype, données de démonstration`,
  },
};

const about = {
  eyebrow: "À propos",
  title: "L'économie circulaire agricole algérienne",
  missionTitle: "Notre mission",
  mission:
    "Les fermes algériennes produisent chaque année beaucoup de palmes, de grignons et de fumier, et une large part est perdue. Nous relions ceux qui ont ces résidus, ceux qui savent les transformer et ceux qui ont besoin de fertilisant.",
  values: [
    { title: "Le local d'abord" },
    { title: "Des données honnêtes" },
    { title: "Une valeur juste" },
  ],
  scopeTitle: `Ce que ${NAME} ne fait pas`,
  scope: `${NAME} ne remplace pas une analyse de laboratoire.`,
};

const howItWorks = {
  eyebrow: "Comment ça marche",
  title: "Du résidu au sol fertile",
  journey: [
    {
      title: "1. Publier le résidu",
      text: "L'agriculteur photographie sa matière, déclare la quantité et le prix, puis publie.",
    },
    {
      title: "2. Trouver la matière",
      text: "L'entreprise voit les annonces qui respectent ses critères, classées par score.",
    },
    {
      title: "3. Acheter et collecter",
      text: "L'entreprise fait une offre, l'agriculteur accepte, la collecte est suivie.",
    },
    {
      title: "4. Produire un lot",
      text: "L'entreprise simule son mélange, puis crée le lot.",
    },
    {
      title: "5. Faire vérifier la qualité",
      text: "Le produit est publié avec son PV de laboratoire, vérifié par un administrateur.",
    },
    {
      title: "6. Recommander, puis commander",
      text: "L'acheteur indique sa culture et reçoit un classement expliqué.",
    },
    {
      title: "7. Lire le passeport",
      text: "Le QR code du lot ouvre une page publique qui retrace son parcours.",
    },
  ],
  aiTitle: "Une IA qui assiste, des personnes qui décident",
  aiText: "L'IA suggère une catégorie ou un classement. Le laboratoire confirme la composition.",
};

// --------------------------------------------------------------------------
// Authentication
// --------------------------------------------------------------------------
const auth = {
  login: {
    title: "Content de vous revoir",
    email: "Adresse e-mail",
    password: "Mot de passe",
    submit: "Se connecter",
    pending: "Connexion...",
    noAccount: "Pas encore de compte ?",
    createAccount: "Créer un compte",
    success: `Bienvenue sur ${NAME}.`,
  },
  register: {
    stepRole: { title: "Choisissez votre rôle" },
    stepAccount: { title: "Créez votre compte" },
    fullName: "Nom complet",
    companyName: "Nom juridique de l'entreprise",
    email: "Adresse e-mail",
    phone: "Téléphone",
    password: "Mot de passe",
    passwordHint: "8 caractères minimum",
    wilaya: "Wilaya",
    wilayaPlaceholder: "Choisir une wilaya",
    acceptedCategories: "Catégories de matière acceptées",
    minQty: "Quantité minimale par annonce (kg)",
    maxDistance: "Distance maximale (km)",
    capacity: "Capacité de traitement (kg / mois)",
    back: "Retour",
    continue: "Continuer",
    submit: "Créer mon compte",
    pending: "Création...",
    haveAccount: "Vous avez déjà un compte ?",
    success: `Compte créé. Bienvenue sur ${NAME}.`,
  },
  guard: {
    checking: "Vérification de votre session...",
    wrongRole: "Cette page est réservée à un autre rôle.",
    expired: "Votre session a expiré. Reconnectez-vous.",
  },
  logout: "Se déconnecter",
  loggedOut: "Vous êtes déconnecté.",
};

// --------------------------------------------------------------------------
// Shared dashboard vocabulary
// --------------------------------------------------------------------------
const ui = {
  loading: "Chargement...",
  saving: "Enregistrement...",
  retry: "Réessayer",
  cancel: "Annuler",
  confirm: "Confirmer",
  close: "Fermer",
  save: "Enregistrer",
  search: "Rechercher",
  filters: "Filtres",
  reset: "Réinitialiser",
  all: "Tout",
  allWilayas: "Toutes les wilayas",
  allCategories: "Toutes les catégories",
  allStatuses: "Tous les statuts",
  edit: "Modifier",
  none: "Aucun",
  unknown: "Non renseigné",
  optional: "facultatif",
  page: "Page",
  previous: "Précédent",
  next: "Suivant",
  results: (total: number) => `${total} résultat${total === 1 ? "" : "s"}`,
  errorTitle: "Cette information n'a pas pu être chargée",
  networkError: (url: string) => `Serveur injoignable. Vérifiez que l'API tourne sur ${url}.`,
  unexpectedError: "Une erreur inattendue est survenue.",
  backToSite: "Retour au site",
  recentActivity: "Activité récente",
};

/** The two pages the router shows when nothing else can be shown. */
const errorPages = {
  notFound: {
    code: "404",
    title: "Page introuvable",
    text: "Cette page n'existe pas ou a été déplacée.",
    cta: "Retour à l'accueil",
  },
  crash: {
    title: "Cette page ne s'est pas chargée",
    text: "Une erreur est survenue de notre côté.",
    retry: "Réessayer",
    home: "Retour à l'accueil",
  },
};

/** Short labels reused by every card, table and detail panel. */
const fields = {
  category: "Catégorie",
  quantity: "Quantité",
  price: "Prix",
  unitPrice: "Prix unitaire",
  total: "Total",
  wilaya: "Wilaya",
  status: "Statut",
  date: "Date",
  supplier: "Fournisseur",
  company: "Entreprise",
  stock: "Stock",
  score: "Score",
  process: "Procédé",
  batch: "Lot",
  product: "Produit",
  availableFrom: "Disponible à partir du",
  disposal: "Élimination déclarée",
  collection: "Collecte",
  createdAt: "Publiée le",
};

const account = {
  title: "Mon compte",
  identity: "Identité",
  fullName: "Nom complet",
  phone: "Téléphone",
  email: "Adresse e-mail",
  emailHint: "Non modifiable",
  role: "Rôle",
  wilaya: "Wilaya",
  position: "Position",
  positionHint: "Sert au calcul des distances",
  useMyPosition: "Utiliser ma position actuelle",
  clearPosition: "Effacer la position",
  saved: "Compte mis à jour.",
  criteria: "Critères d'approvisionnement",
  criteriaEdit: "Modifier mes critères",
  acceptedCategories: "Catégories acceptées",
  minQty: "Quantité minimale",
  maxDistance: "Distance maximale",
  capacity: "Capacité mensuelle",
};

const dash = {
  /**
   * The sidebar, in named groups.
   *
   * A farmer sells and buys, so its pages are split under the two headings
   * that say which side of the loop they belong to. A company does the
   * mirror image.
   */
  groups: {
    sell: "Vendre mes résidus",
    buy: "Acheter du fertilisant",
    buyWaste: "Acheter des résidus",
    sellFertilizer: "Vendre mes fertilisants",
    general: "",
  },
  nav: {
    farmer: {
      home: "Tableau de bord",
      newListing: "Nouvelle annonce",
      listings: "Mes annonces",
      offers: "Offres reçues",
      advisor: "Recommandation",
      orders: "Mes commandes",
      impact: "Mon impact",
    },
    company: {
      home: "Tableau de bord",
      matches: "Correspondances",
      offers: "Mes offres",
      production: "Production & produits",
      orders: "Commandes reçues",
      impact: "Impact",
    },
    admin: {
      home: "Statistiques",
      users: "Utilisateurs",
      lab: "PV de laboratoire",
    },
  },
};

/**
 * Company onboarding: the supply criteria the sign-up no longer asks for.
 *
 * A company that has not set them is sent here once, right after its first
 * sign-in. "Plus tard" is a real answer: nothing is blocked, the matcher
 * simply has nothing to work with until the form is filled.
 */
const onboarding = {
  title: "Vos critères d'approvisionnement",
  categories: "Catégories de matière acceptées",
  categoriesHint: "Au moins une catégorie",
  minQty: "Quantité minimale par lot (kg)",
  maxDistance: "Rayon de collecte (km)",
  capacity: "Capacité de traitement (kg / mois)",
  submit: "Enregistrer mes critères",
  pending: "Enregistrement...",
  later: "Plus tard",
  success: "Critères enregistrés.",
  skipped: "À renseigner depuis votre compte.",
  incomplete: "Choisissez au moins une catégorie.",
};

// --------------------------------------------------------------------------
// Supplier (5.2)
// --------------------------------------------------------------------------
const supplier = {
  home: {
    title: (name: string) => `Salam, ${name}`,
    openListings: "Annonces ouvertes",
    pendingOffers: "Offres en attente",
    earned: "Montant accepté",
    collections: "Collectes en cours",
  },
  create: {
    title: "Nouvelle annonce",
    steps: ["Photo", "Suggestion IA", "Annonce"],
    step1: {
      title: "1 · Photographiez votre matière",
      pick: "Appuyez pour prendre une photo",
      pickHint: "JPEG, PNG ou WebP · 5 Mo maximum",
      change: "Changer la photo",
      analysing: "Analyse de la photo...",
      skip: "Continuer sans photo",
      tooLarge: "Image trop lourde : 5 Mo maximum.",
      badType: "Format non accepté : JPEG, PNG ou WebP.",
    },
    step2: {
      title: "2 · Ce que l'IA a vu",
      category: "Catégorie proposée",
      confidence: "Confiance",
      contamination: "Contamination visible",
      pathways: "Voies de valorisation possibles",
      unavailable: "L'IA n'a pas pu analyser la photo",
      unavailableText: "Choisissez la catégorie vous-même.",
      accept: "Utiliser cette suggestion",
      ignore: "Choisir moi-même",
    },
    step3: {
      title: "3 · Votre annonce",
      category: "Catégorie",
      quantity: "Quantité (kg)",
      price: "Prix demandé (DZD / kg)",
      total: "Total demandé",
      wilaya: "Wilaya",
      position: "Position",
      useMyPosition: "Utiliser ma position actuelle",
      positionSet: (lat: number, lng: number) => `Position : ${lat.toFixed(4)}, ${lng.toFixed(4)}`,
      geolocationFailed: "Position indisponible : le centre de la wilaya sera utilisé.",
      availableFrom: "Disponible à partir du",
      description: "Description",
      descriptionHint: "Variété, état, accès pour le camion...",
      disposal: `Aujourd'hui, sans ${NAME}, cette matière serait :`,
      submit: "Publier l'annonce",
      pending: "Publication...",
      success: "Annonce publiée.",
    },
  },
  listings: {
    title: "Mes annonces",
    empty: {
      title: "Aucune annonce pour le moment",
      cta: "Nouvelle annonce",
    },
    offersCount: (n: number) => `${n} offre${n === 1 ? "" : "s"}`,
    edit: "Modifier",
    editTitle: "Modifier l'annonce",
    close: "Fermer l'annonce",
    closeTitle: "Fermer cette annonce ?",
    closeText: "Elle sera retirée de la recherche.",
    lockedHint: "Annonce réservée : quantité et prix verrouillés",
    updated: "Annonce mise à jour.",
  },
  offers: {
    title: "Offres reçues",
    empty: {
      title: "Aucune offre pour le moment",
      cta: "Voir mes annonces",
    },
    accept: "Accepter",
    reject: "Refuser",
    acceptTitle: "Accepter cette offre ?",
    acceptText: (total: string, company: string) =>
      `${company} achète ce lot pour ${total}. Les autres offres seront refusées. C'est définitif.`,
    rejectTitle: "Refuser cette offre ?",
    rejectText: "Votre annonce reste ouverte aux autres offres.",
    accepted: "Offre acceptée.",
    rejected: "Offre refusée.",
    collection: "Collecte",
    collectionTitle: "Suivi des collectes",
    markCollected: "Confirmer la collecte",
    markCollectedTitle: "Confirmer que la matière a été collectée ?",
    markCollectedText: "C'est définitif.",
    collectionUpdated: "Suivi de collecte mis à jour.",
  },
  impact: {
    title: "Mon impact",
  },
};

// --------------------------------------------------------------------------
// Company (5.3)
// --------------------------------------------------------------------------
const company = {
  home: {
    subtitle: (wilaya: string) => `Unité de transformation · ${wilaya}`,
    newMatches: "Nouvelles correspondances",
    runningTitle: "Production en cours",
    runningManage: "Gérer la production",
    runningCreate: "Créer un lot",
    runningEmpty: {
      title: "Aucun lot en cours",
    },
    colBatch: "Lot",
    colInputs: "Matières",
    colStart: "Début",
    colQuantity: "Production",
    colTarget: "Objectif C/N",
    colStatus: "Statut",
    nextCollectionTitle: "Prochaine collecte",
    nextCollectionCta: "Voir mes offres",
    nextCollectionAccepted: "Offre acceptée le",
    nextCollectionEmpty: {
      title: "Aucune collecte à venir",
    },
    activeBatches: "Lots en cours",
    stock: "Stock de produits",
    ordersToHandle: "Commandes à traiter",
  },
  matches: {
    title: "Correspondances",
    criteriaTitle: "Vos critères",
    noPosition: "Position non renseignée : les distances ne sont pas calculées.",
    missingCriteria: {
      title: "Vos critères ne sont pas renseignés",
      cta: "Renseigner mes critères",
    },
    empty: {
      title: "Aucune annonce ne correspond",
      text: "Élargissez la distance ou baissez le score minimum.",
      cta: "Réinitialiser les filtres",
    },
    score: "Score",
    quantity: "Quantité",
    price: "Prix demandé",
    offer: "Faire une offre",
    filtersTitle: "Filtres",
    maxDistance: "Distance max",
    minScore: "Score minimum",
    maxDistanceHint: (km: string) => `Votre rayon : ${km}`,
    filteredOut: (n: number) =>
      `${n} annonce${n === 1 ? "" : "s"} écartée${n === 1 ? "" : "s"} par vos filtres`,
    radarTitle: "Radar des gisements",
    radarRadius: "Rayon de regroupement (km)",
    radarEmpty: "Aucun gisement à regrouper.",
    clusterListings: (n: number) => `${n} annonce${n === 1 ? "" : "s"}`,
  },
  /** Filter labels, and the criteria names the matcher echoes back. */
  marketplace: {
    category: "Catégorie",
    wilaya: "Wilaya",
    minQty: "Quantité minimale (kg)",
    radius: "Rayon de collecte (km)",
  },
  offer: {
    title: "Faire une offre",
    listing: "Annonce",
    askingPrice: "Prix demandé",
    yourPrice: "Votre prix (DZD / kg)",
    total: "Total de votre offre",
    message: "Message",
    messageHint: "Enlèvement, délai, transport...",
    submit: "Envoyer l'offre",
    pending: "Envoi...",
    success: "Offre envoyée.",
  },
  offers: {
    title: "Mes offres",
    empty: {
      title: "Aucune offre envoyée",
      cta: "Voir les correspondances",
    },
    withdraw: "Retirer",
    withdrawTitle: "Retirer cette offre ?",
    withdrawText: "L'agriculteur ne pourra plus l'accepter.",
    withdrawn: "Offre retirée.",
    schedule: "Planifier la collecte",
    markCollected: "Marquer comme collectée",
    collectedTitle: "Confirmer la collecte ?",
    collectedText: "C'est définitif.",
    impact: "Voir l'impact",
  },
  production: {
    title: "Production & produits",
    tabBatches: "Lots",
    tabProducts: "Produits",
    cnTarget: "C/N cible",
    moistureTarget: "Humidité cible",
    plannerTitle: "Simulateur de mélange",
    processType: "Procédé",
    processHint: "Seul le compostage a des plages cibles",
    inputs: "Matières",
    addPurchased: "Ajouter une matière achetée",
    addManual: "Ajouter une matière à la main",
    purchased: "Achetée",
    manual: "Saisie manuelle",
    noPurchased: "Aucune matière collectée disponible.",
    quantity: "Quantité (kg)",
    moisture: "Humidité (%)",
    contamination: "Contamination visible",
    remove: "Retirer",
    simulate: "Simuler le mélange",
    cn: "Rapport C/N",
    moistureResult: "Humidité",
    targets: "Cibles du procédé",
    warnings: "Alertes",
    suggestions: "Suggestions",
    assumptions: "Hypothèses de calcul",
    blocked: "Calcul bloqué : une matière est inconnue ou contaminée.",
    create: "Créer le lot",
    created: (code: string) => `Lot ${code} créé.`,
    batchesTitle: "Mes lots",
    batchesEmpty: {
      title: "Aucun lot pour l'instant",
    },
    totalQuantity: "Quantité totale",
  },
  batch: {
    title: (code: string) => `Lot ${code}`,
    inputs: "Matières du lot",
    origin: "Origine",
    records: "Étapes enregistrées",
    recordsEmpty: "Aucune étape enregistrée.",
    addRecord: "Enregistrer une étape",
    step: "Étape",
    stepPlaceholder: "Mise en andain, retournement, arrosage...",
    notes: "Notes",
    recordAdded: "Étape enregistrée.",
    toInProgress: "Démarrer la transformation",
    toCompleted: "Marquer comme terminé",
    statusChanged: "Statut du lot mis à jour.",
    forwardOnly: "Le statut d'un lot avance dans un seul sens.",
    publishProduct: "Publier un produit",
  },
  products: {
    title: "Mes produits",
    empty: {
      title: "Aucun produit publié",
      cta: "Production",
    },
    publishTitle: "Publier un produit",
    batch: "Lot",
    batchPlaceholder: "Choisir un lot terminé",
    noCompletedBatch: "Aucun lot terminé disponible.",
    name: "Nom du produit",
    productClass: "Classe",
    classHint: "Un amendement ne remplace pas un engrais NPK",
    price: "Prix (DZD / kg)",
    stock: "Stock (kg)",
    composition: "Composition déclarée au laboratoire",
    n: "Azote N (%)",
    p: "Phosphore P (%)",
    k: "Potassium K (%)",
    om: "Matière organique (%)",
    ph: "pH",
    ec: "Conductivité (dS/m)",
    labName: "Laboratoire",
    labReport: "PV de laboratoire (PDF)",
    labReportHint: "PDF, 10 Mo maximum",
    publish: "Publier le produit",
    published: "Produit publié, en attente de vérification.",
    editTitle: "Modifier le produit",
    priceAndStock: "Prix et stock",
    updated: "Produit mis à jour.",
    passport: "Passeport du lot",
  },
  orders: {
    title: "Commandes reçues",
    empty: {
      title: "Aucune commande",
      cta: "Mes produits",
    },
    confirm: "Confirmer",
    deliver: "Marquer livrée",
    cancel: "Annuler",
    confirmTitle: "Confirmer cette commande ?",
    confirmText: "Le stock sera engagé immédiatement.",
    deliverTitle: "Marquer cette commande comme livrée ?",
    deliverText: "C'est définitif.",
    cancelTitle: "Annuler cette commande ?",
    cancelText: "Le stock engagé sera restitué.",
    updated: "Commande mise à jour.",
  },
  impact: {
    title: "Impact",
    transactions: "Transactions",
    valorised: "Déchets valorisés",
    diverted: "Déchets détournés",
    co2: "Émissions de transport",
  },
};

// --------------------------------------------------------------------------
// Buyer (5.4)
// --------------------------------------------------------------------------
const buyer = {
  home: {
    orders: "Mes commandes",
    spent: "Total commandé",
  },
  advisor: {
    title: "Conseiller fertilisant",
    crop: "Culture",
    cropPlaceholder: "Choisir une culture",
    wilaya: "Wilaya",
    stage: "Stade",
    irrigation: "Irrigation",
    submit: "Demander une recommandation",
    pending: "Analyse...",
    reasonsFor: "Raisons pour",
    reasonsAgainst: "Points d'attention",
    flags: "Signalements",
    verified: "Composition vérifiée",
    order: "Commander",
    details: "Fiche produit",
    empty: {
      title: "Aucune recommandation",
      text: "Essayez une autre culture.",
    },
  },
  product: {
    title: "Fiche produit",
    composition: "Composition",
    lab: "Laboratoire",
    verifiedAt: (date: string) => `Vérifié le ${date}`,
    notVerified: "PV de laboratoire non vérifié",
    passport: "Passeport du lot",
    order: "Commander",
    outOfStock: "Stock épuisé",
  },
  order: {
    title: "Commander",
    product: "Produit",
    unitPrice: "Prix unitaire",
    quantity: "Quantité (kg)",
    available: "Stock disponible",
    estimate: "Total estimé",
    estimateHint: "Total recalculé par le serveur",
    submit: "Passer la commande",
    pending: "Envoi...",
    success: (total: string) => `Commande enregistrée : ${total}.`,
    tooMuch: "La quantité demandée dépasse le stock disponible.",
  },
  orders: {
    title: "Mes commandes",
    empty: {
      title: "Aucune commande",
      cta: "Conseiller",
    },
    cancel: "Annuler",
    cancelTitle: "Annuler cette commande ?",
    cancelText: "Vous pourrez la repasser si le stock est disponible.",
    cancelled: "Commande annulée.",
    passport: "Passeport",
  },
};

// --------------------------------------------------------------------------
// Admin (5.5)
// --------------------------------------------------------------------------
const admin = {
  stats: {
    title: "Statistiques",
    users: "Utilisateurs",
    listings: "Annonces",
    offers: "Offres",
    batches: "Lots",
    products: "Produits",
    orders: "Commandes",
    waste: "Matière (kg)",
    total: "Total",
  },
  users: {
    title: "Utilisateurs",
    search: "Nom ou e-mail",
    role: "Rôle",
    status: "État",
    active: "Actif",
    suspended: "Suspendu",
    suspend: "Suspendre",
    reactivate: "Réactiver",
    suspendTitle: "Suspendre ce compte ?",
    suspendText: "L'utilisateur ne pourra plus se connecter.",
    reactivateTitle: "Réactiver ce compte ?",
    reactivateText: "L'utilisateur pourra se reconnecter.",
    updated: "Compte mis à jour.",
    empty: { title: "Aucun utilisateur", text: "Aucun compte ne correspond." },
  },
  lab: {
    title: "PV de laboratoire",
    pending: "En attente de vérification",
    verified: "Vérifiés",
    verify: "Marquer comme vérifié",
    unverify: "Retirer la vérification",
    verifyTitle: "Marquer ce PV comme vérifié ?",
    verifyText: "Les rapports d'impact du lot seront recalculés.",
    unverifyTitle: "Retirer la vérification ?",
    unverifyText: "La substitution d'engrais sera retirée des rapports.",
    updated: "État du PV mis à jour.",
    empty: { title: "Rien à vérifier", text: "Aucun produit n'attend de vérification." },
    composition: "Composition déclarée",
    passport: "Passeport du lot",
    noReport: "Le PDF du PV doit être obtenu auprès de l'entreprise.",
  },
};

// --------------------------------------------------------------------------
// Public passport (section 12)
// --------------------------------------------------------------------------
const passport = {
  eyebrow: "Passeport de lot",
  title: (code: string) => `Lot ${code}`,
  stages: {
    origin: "1 · Origine",
    collection: "2 · Collecte",
    transformation: "3 · Transformation",
    quality: "4 · Vérification qualité",
    destination: "5 · Destination",
  },
  category: "Catégorie",
  wilaya: "Wilaya",
  month: "Mois",
  quantity: "Quantité reçue",
  supplier: "Fournisseur",
  masked: "Nom masqué à la demande de l'agriculteur",
  company: "Entreprise",
  process: "Procédé",
  steps: "Étapes enregistrées",
  noSteps: "Aucune étape enregistrée.",
  composition: "Composition",
  labUnverified: "PV de laboratoire non vérifié",
  destinationWilaya: "Wilaya de destination",
  destinationDate: "Date",
  noDestination: "Pas encore de destination.",
  qr: "Scannez ce code pour revenir ici",
  notFound: {
    title: "Passeport introuvable",
    text: "Ce code de lot n'existe pas.",
    cta: "Retour à l'accueil",
  },
  copyLink: "Copier le lien",
  linkCopied: "Lien copié.",
};

// --------------------------------------------------------------------------
// The chat assistant (POST /assistant/chat)
// --------------------------------------------------------------------------
const assistant = {
  title: `Assistant ${NAME}`,
  open: "Ouvrir l'assistant",
  close: "Fermer l'assistant",
  placeholder: "Posez votre question...",
  send: "Envoyer",
  pending: "L'assistant réfléchit...",
  you: "Vous",
  greeting: "Je réponds à partir de vos données. Je ne calcule rien moi-même.",
  suggestionsTitle: "Pour commencer",
  suggestions: {
    farmer: [
      "Analyser une photo de résidus",
      "Quel fertilisant pour mes palmiers ?",
      "Où en sont mes offres ?",
    ],
    company: [
      "Trouver des palmes à moins de 100 km",
      "Que dois-je acheter pour 5 t de compost palmes + fumier ?",
      "Commandes à traiter",
    ],
  },
  photo: {
    add: "Joindre une photo",
    attached: (name: string) => `Photo jointe : ${name}`,
    remove: "Retirer la photo",
    tooLarge: "Photo trop volumineuse : 5 Mo maximum.",
    wrongType: "Format non accepté : JPEG, PNG ou WebP.",
    sent: "Photo envoyée",
  },
  action: {
    confirm: "Confirmer",
    cancel: "Annuler",
    pending: "Envoi...",
    cancelled: "Action annulée.",
    offerDone: "Offre envoyée.",
    orderDone: "Commande enregistrée.",
    nothingWritten: "Rien n'est enregistré avant votre confirmation.",
  },
  card: {
    open: "Voir",
    needed: "Besoin",
    covered: "Couvert",
    shortfall: "Manque",
    purchase: "Achat estimé",
    transport: "Transport estimé",
    listings: (n: number) => `${n} annonce${n === 1 ? "" : "s"}`,
    empty: "Aucun résultat.",
  },
  error: "L'assistant n'a pas pu répondre.",
  clear: "Effacer la conversation",
};

// ---------------------------------------------------------------------------
// The bundle, and the shape every other language has to match
// ---------------------------------------------------------------------------
export const fr = {
  brand,
  roleLabels,
  roleShort,
  listingStatusLabels,
  offerStatusLabels,
  collectionStatusLabels,
  batchStatusLabels,
  productClassLabels,
  orderStatusLabels,
  disposalLabels,
  disposalHelp,
  stageLabels,
  irrigationLabels,
  processTypeLabels,
  breakdownLabels,
  notices,
  site,
  about,
  howItWorks,
  auth,
  ui,
  errorPages,
  fields,
  account,
  dash,
  onboarding,
  supplier,
  company,
  buyer,
  admin,
  passport,
  assistant,
};

export type Copy = typeof fr;
