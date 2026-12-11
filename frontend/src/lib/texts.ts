/**
 * Every string the interface shows, in one place (RF-T3).
 *
 * The UI is French. Keeping the copy here — and never inline in a component —
 * is what makes the Arabic right-to-left version a translation job instead of
 * a rewrite: add `ar.ts` with the same shape, pick one at the root, flip
 * `dir="rtl"`. Nothing else has to move.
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
} from "./api-types";

/**
 * The product's identity, declared once.
 *
 * `name` is the wordmark drawn into public/logo.png, so the mark and the text
 * beside it say the same thing. Every string that names the product
 * interpolates it rather than spelling it out: renaming the product is this
 * one line, and nothing else.
 */
const NAME = "WasteToWorth";

export const brand = {
  name: NAME,
  tagline: "Des déchets agricoles à la richesse agricole",
  loop: "déchet → ressource → valeur → croissance",
  /** The page's meta description, read by search engines and link previews. */
  description:
    `${NAME} relie les agriculteurs algériens, les entreprises de transformation et les ` +
    "acheteurs de fertilisants : un seul circuit, trois rôles, chaque lot traçable.",
};

// --------------------------------------------------------------------------
// Enumerated values (SRS 10.1) — the only place they are put into words
// --------------------------------------------------------------------------
export const roleLabels: Record<UserRole, string> = {
  farmer: "Agriculteur",
  company: "Entreprise de transformation",
  admin: "Administrateur",
};

export const roleShort: Record<UserRole, string> = {
  farmer: "Agriculteur",
  company: "Entreprise",
  admin: "Admin",
};

export const listingStatusLabels: Record<ListingStatus, string> = {
  open: "Ouverte",
  reserved: "Réservée",
  collected: "Collectée",
  closed: "Fermée",
};

export const offerStatusLabels: Record<OfferStatus, string> = {
  pending: "En attente",
  accepted: "Acceptée",
  rejected: "Refusée",
  withdrawn: "Retirée",
};

export const collectionStatusLabels: Record<CollectionStatus, string> = {
  pending: "À planifier",
  scheduled: "Planifiée",
  collected: "Collectée",
};

export const batchStatusLabels: Record<BatchStatus, string> = {
  planned: "Planifié",
  in_progress: "En cours",
  completed: "Terminé",
};

export const productClassLabels: Record<ProductClass, string> = {
  compost: "Compost",
  amendment: "Amendement",
  fertilizer: "Fertilisant",
};

export const orderStatusLabels: Record<OrderStatus, string> = {
  placed: "Passée",
  confirmed: "Confirmée",
  delivered: "Livrée",
  cancelled: "Annulée",
};

export const disposalLabels: Record<DisposalMethod, string> = {
  burned: "Brûlé",
  dumped: "Jeté en décharge",
  spread: "Épandu au champ",
  other: "Autre",
  unknown: "Je ne sais pas",
};

export const disposalHelp: Record<DisposalMethod, string> = {
  burned: "Compte comme déchet détourné",
  dumped: "Compte comme déchet détourné",
  spread: "Déjà valorisé : non compté comme détourné",
  other: "Non compte comme détourné",
  unknown: "Non compte comme détourné",
};

export const stageLabels: Record<CropStage, string> = {
  planting: "Plantation",
  vegetative: "Croissance végétative",
  flowering: "Floraison",
  fruiting: "Fructification",
  post_harvest: "Après récolte",
};

export const irrigationLabels: Record<Irrigation, string> = {
  drip: "Goutte à goutte",
  sprinkler: "Aspersion",
  flood: "Gravitaire / submersion",
  rainfed: "Pluvial",
};

export const textureLabels: Record<string, string> = {
  sandy: "Sableux",
  loamy: "Limoneux",
  clay: "Argileux",
  silty: "Silteux",
  unknown: "Je ne sais pas",
};

/** Process types the planner knows. Only composting has seeded target ranges. */
export const processTypeLabels: Record<string, string> = {
  composting: "Compostage",
  vermicomposting: "Lombricompostage",
  drying: "Séchage",
};

export const breakdownLabels: Record<string, string> = {
  type: "Type de matière",
  quantity: "Quantité",
  distance: "Distance",
  timing: "Disponibilité",
};

// --------------------------------------------------------------------------
// Repeated warnings — the product discipline of SRS 1.2, 6 and 13
// --------------------------------------------------------------------------
export const notices = {
  ai: "Suggestion à vérifier",
  aiLong:
    "L'IA suggère, le code calcule, le laboratoire confirme. Une photo ne détermine ni la composition chimique, ni l'humidité, ni la sécurité sanitaire.",
  indicative: "Indicatif",
  estimates: "Estimations indicatives.",
  indicativeLong:
    "Donnée de référence sans source vérifiée : affichée à titre indicatif (règle 13.10).",
  noDose:
    "Aucune dose d'application n'est fournie : suivez l'étiquette du produit et demandez l'avis d'un agronome.",
  labRequired: "Analyse de laboratoire requise",
  labVerified: "Composition vérifiée",
  labPending: "En attente de vérification",
  declarative:
    "Le mode d'élimination est déclaratif : l'indicateur « déchet détourné » ne le vérifie pas (règle 13.14).",
};

// --------------------------------------------------------------------------
// Public site
// --------------------------------------------------------------------------
export const site = {
  nav: {
    home: "Accueil",
    howItWorks: "Comment ça marche",
    about: "À propos",
    login: "Connexion",
    register: "Commencer",
    dashboard: "Mon espace",
    openMenu: "Ouvrir le menu",
  },
  hero: {
    eyebrow: "Agritech circulaire algérienne",
    title: "Transformer les déchets agricoles en nouvelles opportunités",
    text: `${brand.name} relie les agriculteurs qui ont des résidus, les entreprises qui savent les transformer et les agriculteurs qui ont besoin de sols vivants. Un seul circuit, trois rôles, chaque lot traçable.`,
    primary: "Commencer",
    secondary: "Comment ça marche",
  },
  /**
   * The search card over the hero. It is a teaser, not a search: the public
   * site carries no catalogue, so submitting it opens the sign-up — or the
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
    note: "Aperçu : la recherche complète s'ouvre dans votre espace.",
  },
  loop: {
    eyebrow: "Le circuit",
    title: "Un cycle, trois acteurs",
    text: "Du résidu brûlé au sol fertile, sans sortir de la région.",
    steps: [
      {
        title: "L'agriculteur vend ses résidus",
        text: "Palmes de dattier, grignons d'olive, fumier : il publie ce qu'il à, au lieu de le brûler.",
      },
      {
        title: "L'entreprise transforme la matière",
        text: "Une entreprise proche achète la matière, compose son mélange et produit un lot identifié.",
      },
      {
        title: "L'agriculteur achète local",
        text: "Un autre agriculteur achète le produit fini, avec sa composition et son passeport de lot.",
      },
    ],
  },
  roles: {
    eyebrow: "Deux rôles",
    title: "Ou vous situez-vous ?",
    text: "Choisissez votre rôle : votre espace est prêt.",
    cta: "Commencer",
    items: [
      {
        role: "farmer" as UserRole,
        title: "Agriculteur",
        text: "Vendez vos palmes, grignons ou fumier, et achetez le fertilisant produit à côté de chez vous. Un seul compte pour les deux.",
      },
      {
        role: "company" as UserRole,
        title: "Entreprise",
        text: "Trouvez la matière compatible autour de vous, composez vos lots et publiez vos produits.",
      },
    ],
  },
  /**
   * The two showcases. Every card is marked "Aperçu" and carries no name, no
   * price and no identifier: these are illustrations of what the platform
   * holds, not listings. The real ones live behind the sign-in.
   */
  preview: "Aperçu",
  previewCta: `Voir sur ${brand.name}`,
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
    realNote:
      "Totaux anonymisés de GET /impact/national : les wilayas de moins de trois contributeurs ne sont pas comptées.",
    pilotLabel: "Objectifs du pilote",
    pilotNote:
      "Objectifs du projet pilote, non encore atteints : aucun chiffre n'est encore mesure.",
    loading: "Chargement des chiffres...",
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
    title: "Construisons ensemble une agriculture plus circulaire",
    text: "Fournisseur, transformateur ou acheteur : votre espace est prêt.",
    button: `Rejoindre ${brand.name}`,
  },
  footer: {
    text: `${brand.name} construit l'économie circulaire agricole algérienne : des résidus de ferme aux fertilisants locaux.`,
    legal: `${brand.name} — prototype, données de démonstration`,
    specNote: "Les valeurs de référence sans source vérifiée sont affichées comme indicatives.",
  },
};

export const about = {
  eyebrow: "À propos",
  title: "Faire pousser l'économie circulaire algérienne",
  text: `${brand.name} est une plateforme algérienne qui transforme les déchets agricoles en nouvelle valeur pour les agriculteurs, les entreprises et les sols.`,
  missionTitle: "Notre mission",
  mission:
    "Chaque année, les fermes algériennes produisent de grandes quantités de palmes de dattier, de grignons d'olive et de fumier. Une large part est perdue. Nous relions ceux qui détiennent ces ressources à ceux qui savent les transformer, et aux agriculteurs qui ont besoin de sols plus vivants.",
  values: [
    {
      title: "Le local d'abord",
      text: "Les résidus d'une wilaya deviennent le fertilisant du champ voisin : moins d'importations, des trajets plus courts.",
    },
    {
      title: "Des données honnêtes",
      text: "Nous affichons la composition déclarée au laboratoire et signalons tout ce qui n'est pas encore vérifié.",
    },
    {
      title: "Une valeur juste",
      text: "Les agriculteurs gagnent sur des résidus qui finissaient brûlés ou jetés.",
    },
  ],
  scopeTitle: `Ce que ${brand.name} ne prétend pas faire`,
  scope: `${brand.name} contribue à la diversification économique et à la gestion durable des ressources. Elle ne résout pas la dépendance aux hydrocarbures, et ne remplace pas une analyse de laboratoire.`,
};

export const howItWorks = {
  eyebrow: "Comment ça marche",
  title: "Du résidu au sol fertile",
  text: "Sept étapes, trois rôles, un lot traçable de bout en bout.",
  journey: [
    {
      title: "1. Publier le résidu",
      text: "L'agriculteur photographie sa matière. L'IA propose une catégorie et un état visible ; il corrige si besoin, déclare la quantité en kg, son prix en DZD par kg et le mode d'élimination actuel, puis publie.",
    },
    {
      title: "2. Trouver la matière",
      text: "Le moteur de correspondance classe les annonces selon les critères de l'entreprise : catégories acceptées, quantité minimale, distance maximale. Chaque score est détaillé et le coût de transport estimé.",
    },
    {
      title: "3. Acheter et collecter",
      text: "L'entreprise fait une offre, l'agriculteur accepte, la collecte passe de « à planifier » à « planifiée » puis « collectée ». Les autres offres sont refusées automatiquement.",
    },
    {
      title: "4. Produire un lot",
      text: "L'entreprise simule son mélange (rapport C/N, humidité, alertes), crée le lot — code DZ-AAAA-NNN — et enregistre ses étapes de transformation.",
    },
    {
      title: "5. Faire vérifier la qualité",
      text: "Le produit est publié avec sa composition et le PV du laboratoire. Il reste « en attente de vérification » jusqu'à validation par un administrateur.",
    },
    {
      title: "6. Recommander, puis commander",
      text: "L'agriculteur acheteur décrit sa culture et son sol. Il reçoit un classement expliqué — raisons pour, raisons contre — et commande ; le total est toujours recalculé par le serveur.",
    },
    {
      title: "7. Lire le passeport",
      text: "Le QR code du lot ouvre un passeport public : origine, collecte, transformation, qualité, destination. Et la contribution environnementale de la transaction.",
    },
  ],
  aiTitle: "Une IA qui assiste, des personnes qui décident",
  aiText:
    "Nos moteurs proposent des catégories, des correspondances et des produits. Ils ne remplacent jamais une analyse de laboratoire : composition, humidité et sécurité viennent d'un PV vérifié.",
};

// --------------------------------------------------------------------------
// Authentication
// --------------------------------------------------------------------------
export const auth = {
  login: {
    title: "Content de vous revoir",
    text: `Connectez-vous à votre espace ${brand.name}.`,
    email: "Adresse e-mail",
    password: "Mot de passe",
    submit: "Se connecter",
    pending: "Connexion...",
    noAccount: "Pas encore de compte ?",
    createAccount: "Créer un compte",
    success: `Bienvenue sur ${brand.name}.`,
  },
  register: {
    stepRole: { title: "Choisissez votre rôle", text: "Comment participez-vous au circuit ?" },
    stepAccount: { title: "Créez votre compte", text: "Quelques informations pour commencer." },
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
    success: `Compte créé. Bienvenue sur ${brand.name}.`,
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
export const ui = {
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
  allClasses: "Toutes les classes",
  allCrops: "Toutes les cultures",
  edit: "Modifier",
  none: "Aucun",
  unknown: "Non renseigné",
  optional: "facultatif",
  page: "Page",
  previous: "Précédent",
  next: "Suivant",
  results: (total: number) => `${total} résultat${total === 1 ? "" : "s"}`,
  errorTitle: "Cette information n'a pas pu être chargée",
  backToSite: "Retour au site",
  whatToDo: "Que faire maintenant",
  recentActivity: "Activité récente",
};

/** The two pages the router shows when nothing else can be shown. */
export const errorPages = {
  notFound: {
    code: "404",
    title: "Page introuvable",
    text: "Cette page n'existe pas ou a été déplacée.",
    cta: "Retour à l'accueil",
  },
  crash: {
    title: "Cette page ne s'est pas chargée",
    text: "Une erreur est survenue de notre côté. Réessayez ou revenez à l'accueil.",
    retry: "Réessayer",
    home: "Retour à l'accueil",
  },
};

/** Short labels reused by every card, table and detail panel. */
export const fields = {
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

export const account = {
  title: "Mon compte",
  subtitle: "Vos coordonnées et, pour une entreprise, vos critères d'approvisionnement.",
  identity: "Identité",
  fullName: "Nom complet",
  phone: "Téléphone",
  email: "Adresse e-mail",
  emailHint: "L'adresse de connexion ne peut pas être modifiée.",
  role: "Rôle",
  wilaya: "Wilaya",
  position: "Position",
  positionHint:
    "Utilisée pour calculer les distances. Par défaut, le centre de votre wilaya est utilisé.",
  useMyPosition: "Utiliser ma position actuelle",
  clearPosition: "Effacer la position",
  saved: "Compte mis à jour.",
  criteria: "Critères d'approvisionnement",
  criteriaHint: "Ces critères décident de ce que le moteur de correspondance vous propose.",
  criteriaEdit: "Modifier mes critères",
  acceptedCategories: "Catégories acceptées",
  minQty: "Quantité minimale",
  maxDistance: "Distance maximale",
  capacity: "Capacité mensuelle",
};

export const dash = {
  /**
   * The sidebar, in named groups.
   *
   * A farmer sells and buys, so its pages are split under the two headings
   * that say which side of the loop they belong to. A company does the
   * mirror image. The group titles are what keep one role's twelve links
   * readable.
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
      catalog: "Catalogue",
      orders: "Mes commandes",
      soil: "Mon sol",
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
export const onboarding = {
  title: "Vos critères d'approvisionnement",
  subtitle:
    "Ils servent au moteur de correspondance : seules les annonces qui les respectent vous seront proposées.",
  why: "Vous pouvez les changer à tout moment depuis votre compte.",
  categories: "Catégories de matière acceptées",
  categoriesHint: "Au moins une catégorie.",
  minQty: "Quantité minimale par lot (kg)",
  maxDistance: "Rayon de collecte (km)",
  capacity: "Capacité de traitement (kg / mois)",
  submit: "Enregistrer mes critères",
  pending: "Enregistrement...",
  later: "Plus tard",
  success: "Critères enregistrés. Vos correspondances sont prêtes.",
  skipped: "Vous pourrez renseigner vos critères depuis votre compte.",
  incomplete: "Choisissez au moins une catégorie de matière.",
};

// --------------------------------------------------------------------------
// Supplier (5.2)
// --------------------------------------------------------------------------
export const supplier = {
  home: {
    title: (name: string) => `Salam, ${name}`,
    subtitle: "Voici l'état de vos résidus cette semaine.",
    openListings: "Annonces ouvertes",
    openListingsHint: "Visibles par les entreprises proches de chez vous",
    pendingOffers: "Offres en attente",
    pendingOffersHint: "Offres d'entreprises en attente de votre réponse",
    earned: "Montant accepté",
    earnedHint: "Offres acceptées, toutes collectes confondues",
    collections: "Collectes en cours",
    collectionsHint: "Matière vendue qui n'a pas encore été enlevée",
    nextSteps: {
      answer: {
        title: (n: number) =>
          `${n} offre${n === 1 ? "" : "s"} attend${n === 1 ? "" : "ent"} votre réponse`,
        text: "Accepter une offre réserve l'annonce et refuse automatiquement les autres.",
        cta: "Voir les offres",
      },
      collection: {
        title: "Une collecte est en cours",
        text: "Suivez son avancement : à planifier, planifiée, collectée.",
        cta: "Suivre la collecte",
      },
      allGood: {
        title: "Tout est à jour",
        text: "Publiez une nouvelle annonce des que vous avez de la matière disponible.",
        cta: "Nouvelle annonce",
      },
    },
  },
  create: {
    title: "Nouvelle annonce",
    subtitle: "Trois étapes : la photo, la suggestion de l'IA, votre annonce.",
    steps: ["Photo", "Suggestion IA", "Annonce"],
    step1: {
      title: "1 · Photographiez votre matière",
      text: "Prenez la photo au plus près du tas, en pleine lumière.",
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
      condition: "État visible",
      contamination: "Contamination visible",
      pathways: "Voies de valorisation possibles",
      unavailable: "L'IA n'a pas pu analyser la photo",
      unavailableText:
        "Ce n'est pas bloquant : choisissez vous-même la catégorie à l'étape suivante.",
      accept: "Utiliser cette suggestion",
      ignore: "Choisir moi-même",
    },
    step3: {
      title: "3 · Votre annonce",
      category: "Catégorie",
      categoryHint: "Vous pouvez corriger la suggestion de l'IA.",
      quantity: "Quantité (kg)",
      price: "Prix demande (DZD / kg)",
      total: "Total demande",
      wilaya: "Wilaya",
      position: "Position",
      positionHint:
        "Par défaut, le centre de votre wilaya. Une position précise améliore le calcul des distances.",
      useMyPosition: "Utiliser ma position actuelle",
      positionSet: (lat: number, lng: number) => `Position : ${lat.toFixed(4)}, ${lng.toFixed(4)}`,
      geolocationFailed: "Position indisponible : le centre de la wilaya sera utilisé.",
      availableFrom: "Disponible à partir du",
      description: "Description",
      descriptionHint: "Variété, état, conditions d'accès pour le camion...",
      disposal: `Aujourd'hui, sans ${brand.name}, cette matière serait :`,
      disposalHint: notices.declarative,
      submit: "Publier l'annonce",
      pending: "Publication...",
      success: "Annonce publiée.",
    },
  },
  listings: {
    title: "Mes annonces",
    subtitle: "Modifiez une annonce ouverte, suivez celles qui sont réservées.",
    empty: {
      title: "Aucune annonce pour le moment",
      text: "Publiez votre première annonce : une photo et une quantité suffisent.",
      cta: "Nouvelle annonce",
    },
    offersCount: (n: number) => `${n} offre${n === 1 ? "" : "s"}`,
    edit: "Modifier",
    editTitle: "Modifier l'annonce",
    close: "Fermer l'annonce",
    closeTitle: "Fermer cette annonce ?",
    closeText:
      "Fermer l'annonce la retire de la recherche. Les offres en attente resteront visibles.",
    lockedHint: "Annonce réservée : la quantité et le prix ne sont plus modifiables.",
    updated: "Annonce mise à jour.",
  },
  offers: {
    title: "Offres reçues",
    subtitle: "Accepter une offre réserve l'annonce et refuse les autres.",
    empty: {
      title: "Aucune offre pour le moment",
      text: "Les entreprises voient vos annonces ouvertes. Une annonce bien décrite reçoit plus d'offres.",
      cta: "Voir mes annonces",
    },
    accept: "Accepter",
    reject: "Refuser",
    acceptTitle: "Accepter cette offre ?",
    acceptText: (total: string, company: string) =>
      `${company} vous achète ce lot pour ${total}. L'annonce passe en « réservée » et les autres offres en attente seront refusées. C'est définitif.`,
    rejectTitle: "Refuser cette offre ?",
    rejectText: "L'entreprise en sera informée. Votre annonce reste ouverte aux autres offres.",
    accepted: "Offre acceptée. La collecte peut être planifiée.",
    rejected: "Offre refusée.",
    collection: "Collecte",
    collectionTitle: "Suivi des collectes",
    markCollected: "Confirmer la collecte",
    markCollectedTitle: "Confirmer que la matière a été collectée ?",
    markCollectedText:
      "Le suivi de collecte avance dans un seul sens : après « collectée », aucun retour n'est possible.",
    collectionUpdated: "Suivi de collecte mis à jour.",
  },
  impact: {
    title: "Mon impact",
    subtitle: "Calculé uniquement sur les transactions collectées et utilisées dans un lot.",
  },
};

// --------------------------------------------------------------------------
// Company (5.3)
// --------------------------------------------------------------------------
export const company = {
  home: {
    subtitle: (wilaya: string) => `Unité de transformation · ${wilaya}`,
    newMatches: "Nouvelles correspondances",
    newMatchesHint: "Annonces ouvertes qui respectent vos critères",
    activeBatchesHint: "Lots planifiés ou en cours de transformation",
    stockHint: "Produits publiés, disponibles à la vente",
    ordersHint: "Commandes passées qui attendent votre confirmation",
    runningTitle: "Production en cours",
    runningSubtitle: "Vos lots qui ne sont pas encore terminés.",
    runningManage: "Gérer la production",
    runningCreate: "Créer un lot",
    runningEmpty: {
      title: "Aucun lot en cours",
      text: "Simulez un mélange à partir de la matière collectée, puis créez le lot.",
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
      text: "Dès qu'un agriculteur accepte une de vos offres, la collecte apparaît ici.",
    },
    activeBatches: "Lots en cours",
    stock: "Stock de produits",
    ordersToHandle: "Commandes à traiter",
    nextSteps: {
      criteria: {
        title: "Complétez vos critères",
        text: "Sans catégories acceptées, quantité minimale et distance maximale, le moteur ne peut rien proposer.",
        cta: "Mon compte",
      },
      match: {
        title: (n: number) =>
          `${n} annonce${n === 1 ? "" : "s"} correspond${n === 1 ? "" : "ent"} à vos critères`,
        text: "Faites une offre sur celle qui vous convient : prix au kg, message, et c'est parti.",
        cta: "Voir les correspondances",
      },
      collect: {
        title: "Une collecte attend d'être planifiée",
        text: "Faites avancer le suivi : à planifier, planifiée, collectée.",
        cta: "Mes offres",
      },
      batch: {
        title: "Transformez la matière collectée",
        text: "Simulez le mélange, puis créez le lot avec son code DZ-AAAA-NNN.",
        cta: "Production",
      },
      publish: {
        title: "Publiez un produit",
        text: "Un lot terminé peut devenir un produit avec sa composition et son PV de laboratoire.",
        cta: "Mes produits",
      },
      orders: {
        title: (n: number) => `${n} commande${n === 1 ? "" : "s"} à confirmer`,
        text: "Le stock est engagé à la confirmation, et restitué en cas d'annulation.",
        cta: "Commandes reçues",
      },
    },
  },
  matches: {
    title: "Correspondances",
    subtitle:
      "Classement indicatif : seules les annonces qui respectent vos critères apparaissent.",
    criteriaTitle: "Vos critères",
    noPosition:
      "Votre position n'est pas renseignée : les distances ne peuvent pas être calculées. Ajoutez-la dans Mon compte.",
    missingCriteria: {
      title: "Vos critères ne sont pas renseignés",
      text: "Le moteur a besoin de vos catégories acceptées, de votre quantité minimale et de votre distance maximale.",
      cta: "Renseigner mes critères",
    },
    empty: {
      title: "Aucune annonce ne correspond",
      text: "Aucune annonce ouverte ne respecte ces filtres aujourd'hui. Élargissez la distance ou baissez le score minimum.",
      cta: "Réinitialiser les filtres",
    },
    score: "Score",
    quantity: "Quantité",
    price: "Prix demandé",
    offer: "Faire une offre",
    filtersTitle: "Filtres",
    maxDistance: "Distance max",
    minScore: "Score minimum",
    maxDistanceHint: (km: string) => `Dans la limite de votre rayon de collecte (${km}).`,
    filteredOut: (n: number) =>
      `${n} annonce${n === 1 ? "" : "s"} écartée${n === 1 ? "" : "s"} par vos filtres`,
    radarTitle: "Radar des gisements",
    radarSubtitle: "Regroupement par distance : les zones où plusieurs annonces se concentrent.",
    radarRadius: "Rayon de regroupement (km)",
    radarEmpty: "Aucun gisement à regrouper pour l'instant.",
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
    askingPrice: "Prix demande",
    yourPrice: "Votre prix (DZD / kg)",
    total: "Total de votre offre",
    message: "Message",
    messageHint: "Conditions d'enlèvement, délai, moyen de transport...",
    submit: "Envoyer l'offre",
    pending: "Envoi...",
    success: "Offre envoyée.",
  },
  offers: {
    title: "Mes offres",
    subtitle: "Suivez vos offres et faites avancer les collectes.",
    empty: {
      title: "Aucune offre envoyée",
      text: "Commencez par les correspondances : elles respectent déjà vos critères.",
      cta: "Voir les correspondances",
    },
    withdraw: "Retirer",
    withdrawTitle: "Retirer cette offre ?",
    withdrawText: "L'agriculteur ne pourra plus l'accepter.",
    withdrawn: "Offre retirée.",
    schedule: "Planifier la collecte",
    markCollected: "Marquer comme collectée",
    collectedTitle: "Confirmer la collecte ?",
    collectedText:
      "Le suivi avance dans un seul sens. La matière devient utilisable dans un lot de production.",
    impact: "Voir l'impact",
  },
  production: {
    title: "Production & produits",
    subtitle: "Simulez le mélange, créez le lot, puis publiez le produit.",
    tabBatches: "Lots",
    tabProducts: "Produits",
    cnTarget: "C/N cible",
    moistureTarget: "Humidité cible",
    plannerTitle: "Simulateur de mélange",
    plannerSubtitle:
      "Résultats indicatifs, calculés sur des valeurs de référence : le laboratoire confirme.",
    processType: "Procédé",
    processHint:
      "Seul le compostage dispose de plages cibles de référence. Pour les autres procédés, le simulateur calcule le C/N et l'humidité sans les comparer à une cible.",
    inputs: "Matières",
    addPurchased: "Ajouter une matière achetée",
    addManual: "Ajouter une matière à la main",
    purchased: "Achetée",
    manual: "Saisie manuelle",
    manualHint: "Matière hors plateforme : le lot la signale comme saisie manuelle.",
    noPurchased:
      "Aucune matière collectée disponible. Une annonce doit avoir été achetée et collectée pour entrer dans un lot.",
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
    blocked:
      "Calcul bloqué : une matière est inconnue ou présente une contamination visible. Une vérification humaine est nécessaire (règle 13.6).",
    create: "Créer le lot",
    created: (code: string) => `Lot ${code} créé.`,
    batchesTitle: "Mes lots",
    batchesEmpty: {
      title: "Aucun lot pour l'instant",
      text: "Simulez d'abord votre mélange, puis créez le lot : il recevra un code DZ-AAAA-NNN.",
    },
    totalQuantity: "Quantité totale",
  },
  batch: {
    title: (code: string) => `Lot ${code}`,
    subtitle: "Matières, étapes et avancement du lot.",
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
    completedHint: "Un lot terminé peut devenir un produit.",
    publishProduct: "Publier un produit",
  },
  products: {
    title: "Mes produits",
    subtitle: "Prix, stock et état de vérification du laboratoire.",
    empty: {
      title: "Aucun produit publié",
      text: "Terminez un lot, puis publiez-le avec sa composition et son PV de laboratoire.",
      cta: "Production",
    },
    publishTitle: "Publier un produit",
    batch: "Lot",
    batchPlaceholder: "Choisir un lot terminé",
    noCompletedBatch: "Aucun lot terminé disponible.",
    name: "Nom du produit",
    productClass: "Classe",
    classHint: "Un amendement améliore le sol ; il ne remplace pas un engrais NPK.",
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
    labReportHint: "PDF, 10 Mo maximum.",
    publish: "Publier le produit",
    published: "Produit publié. Il reste non vérifié jusqu'à validation par un administrateur.",
    editTitle: "Modifier le produit",
    priceAndStock: "Prix et stock",
    updated: "Produit mis à jour.",
    passport: "Passeport du lot",
  },
  orders: {
    title: "Commandes reçues",
    subtitle: "Le stock est engagé à la confirmation et restitué en cas d'annulation.",
    empty: {
      title: "Aucune commande",
      text: "Vos produits vérifiés apparaissent dans le conseiller des acheteurs.",
      cta: "Mes produits",
    },
    confirm: "Confirmer",
    deliver: "Marquer livrée",
    cancel: "Annuler",
    confirmTitle: "Confirmer cette commande ?",
    confirmText: "Le stock du produit sera engagé immédiatement.",
    deliverTitle: "Marquer cette commande comme livrée ?",
    deliverText: "Cette étape est définitive.",
    cancelTitle: "Annuler cette commande ?",
    cancelText: "Le stock engagé sera restitué.",
    updated: "Commande mise à jour.",
  },
  impact: {
    title: "Impact",
    subtitle: "Calculé uniquement sur les transactions collectées et utilisées dans un lot.",
    transactions: "Transactions",
    valorised: "Déchets valorisés",
    diverted: "Déchets détournés",
    co2: "Émissions de transport",
  },
};

// --------------------------------------------------------------------------
// Buyer (5.4)
// --------------------------------------------------------------------------
export const buyer = {
  home: {
    subtitle: "Votre sol, vos recommandations, vos commandes.",
    soilTitle: "Mon sol",
    soilEmpty: "Sol non renseigné",
    orders: "Mes commandes",
    ordersHint: "Commandes de fertilisant passées et non livrées",
    spent: "Total commandé",
    spentHint: "Toutes vos commandes, hors annulations",
    phHint: "Acidité de votre sol, telle que vous l'avez renseignée",
    omHint: "Matière organique : ce qu'un amendement vient compléter",
    nextSteps: {
      soil: {
        title: "Décrivez votre sol",
        text: "pH, salinité, matière organique : chaque valeur connue affine la recommandation. Tout est facultatif.",
        cta: "Mon sol",
      },
      advise: {
        title: "Demandez une recommandation",
        text: "Choisissez votre culture : vous recevrez un classement expliqué, raisons pour et raisons contre.",
        cta: "Conseiller",
      },
      order: {
        title: "Commandez votre fertilisant",
        text: "Le total est toujours recalculé par le serveur, au prix du jour.",
        cta: "Catalogue",
      },
    },
  },
  soil: {
    title: "Mon sol",
    subtitle: "Toutes les valeurs sont facultatives : renseignez ce que vous connaissez.",
    wilaya: "Wilaya de la parcelle",
    ph: "pH",
    phHint: "Entre 3 et 10.",
    ec: "Salinité (dS/m)",
    ecHint: "Conductivité électrique de l'extrait.",
    om: "Matière organique (%)",
    texture: "Texture",
    fromLab: "Ces valeurs viennent d'une analyse de laboratoire",
    fromLabHint:
      "Sans analyse, elles sont traitées comme déclaratives et la recommandation le signale.",
    saved: "Profil de sol enregistré.",
    lastUpdate: (date: string) => `Dernière mise à jour : ${date}`,
  },
  advisor: {
    title: "Conseiller fertilisant",
    subtitle: "Un classement expliqué, basé sur votre culture et votre sol.",
    crop: "Culture",
    cropPlaceholder: "Choisir une culture",
    wilaya: "Wilaya",
    stage: "Stade",
    irrigation: "Irrigation",
    useMySoil: "Utiliser mon profil de sol",
    soilMissing: "Aucun profil de sol enregistré.",
    soilLink: "Renseigner mon sol",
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
      text: "Aucun produit ne convient à cette culture pour l'instant. Consultez le catalogue complet.",
      cta: "Catalogue",
    },
  },
  catalog: {
    title: "Catalogue",
    subtitle: "Les produits publiés par les entreprises de transformation.",
    productClass: "Classe",
    wilaya: "Wilaya",
    crop: "Culture",
    maxPrice: "Prix maximum (DZD / kg)",
    compare: "Comparer",
    compareTitle: "Comparaison",
    compareHint: "Sélectionnez 2 ou 3 produits.",
    compareFull: "Comparaison limitée à 3 produits.",
    clearCompare: "Vider la comparaison",
    empty: {
      title: "Aucun produit trouvé",
      text: "Modifiez vos filtres : les entreprises publient au fil de leurs lots.",
    },
    stock: "Stock",
    producer: "Producteur",
  },
  product: {
    title: "Fiche produit",
    composition: "Composition",
    lab: "Laboratoire",
    verifiedAt: (date: string) => `Vérifié le ${date}`,
    notVerified: "PV de laboratoire non encore vérifié par un administrateur",
    passport: "Passeport du lot",
    passportHint: "Scannez le QR code ou ouvrez le lien : il est public.",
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
    estimateHint: "Le total définitif est recalculé par le serveur (règle 13.8).",
    submit: "Passer la commande",
    pending: "Envoi...",
    success: (total: string) => `Commande enregistrée : ${total}.`,
    tooMuch: "La quantité demandée dépasse le stock disponible.",
  },
  orders: {
    title: "Mes commandes",
    subtitle: "Suivez vos commandes et annulez tant qu'elles ne sont pas confirmées.",
    empty: {
      title: "Aucune commande",
      text: "Demandez une recommandation, puis commandez le produit qui convient à votre sol.",
      cta: "Conseiller",
    },
    cancel: "Annuler",
    cancelTitle: "Annuler cette commande ?",
    cancelText: "Vous pourrez la repasser plus tard, si le stock est toujours disponible.",
    cancelled: "Commande annulée.",
    passport: "Passeport",
  },
};

// --------------------------------------------------------------------------
// Admin (5.5)
// --------------------------------------------------------------------------
export const admin = {
  stats: {
    title: "Statistiques",
    subtitle: "État de la plateforme.",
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
    subtitle: "Suspendre ou réactiver un compte.",
    search: "Nom ou e-mail",
    role: "Rôle",
    status: "État",
    active: "Actif",
    suspended: "Suspendu",
    suspend: "Suspendre",
    reactivate: "Réactiver",
    suspendTitle: "Suspendre ce compte ?",
    suspendText: "L'utilisateur ne pourra plus se connecter tant qu'il est suspendu.",
    reactivateTitle: "Réactiver ce compte ?",
    reactivateText: "L'utilisateur pourra se reconnecter immédiatement.",
    updated: "Compte mis à jour.",
    empty: { title: "Aucun utilisateur", text: "Aucun compte ne correspond à ces filtres." },
  },
  lab: {
    title: "PV de laboratoire",
    subtitle:
      "Un produit reste non vérifié jusqu'à votre validation. La vérification débloque la substitution d'engrais dans les rapports d'impact.",
    pending: "En attente de vérification",
    verified: "Vérifiés",
    verify: "Marquer comme vérifié",
    unverify: "Retirer la vérification",
    verifyTitle: "Marquer ce PV comme vérifié ?",
    verifyText:
      "Le produit sera présenté comme vérifié et les rapports d'impact de son lot seront recalculés.",
    unverifyTitle: "Retirer la vérification ?",
    unverifyText:
      "Le produit redeviendra « en attente de vérification » et la substitution d'engrais sera retirée des rapports.",
    updated: "État du PV mis à jour.",
    empty: { title: "Rien à vérifier", text: "Aucun produit n'attend de vérification." },
    composition: "Composition déclarée",
    passport: "Passeport du lot",
    noReport:
      "L'API n'expose aucun lien vers le PDF du PV : il doit être obtenu auprès de l'entreprise avant de valider. La composition ci-dessus est celle déclarée par l'entreprise.",
  },
};

// --------------------------------------------------------------------------
// Public passport (section 12)
// --------------------------------------------------------------------------
export const passport = {
  eyebrow: "Passeport de lot",
  title: (code: string) => `Lot ${code}`,
  subtitle: "Page publique : aucune donnée personnelle, aucun compte nécessaire.",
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
  noDestination: "Pas encore de destination : ce lot n'a pas encore été commandé.",
  qr: "Scannez ce code pour revenir à cette page",
  notFound: {
    title: "Passeport introuvable",
    text: "Ce code de lot n'existe pas, ou le produit n'est plus publié.",
    cta: "Retour à l'accueil",
  },
  copyLink: "Copier le lien",
  linkCopied: "Lien copié.",
};
