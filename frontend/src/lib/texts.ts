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
export const brand = {
  name: "WasteToWorth",
  tagline: "Des dechets agricoles a la richesse agricole",
  loop: "dechet → ressource → valeur → croissance",
};

// --------------------------------------------------------------------------
// Enumerated values (SRS 10.1) — the only place they are put into words
// --------------------------------------------------------------------------
export const roleLabels: Record<UserRole, string> = {
  supplier: "Agriculteur fournisseur",
  company: "Entreprise de transformation",
  buyer: "Agriculteur acheteur",
  admin: "Administrateur",
};

export const roleShort: Record<UserRole, string> = {
  supplier: "Fournisseur",
  company: "Entreprise",
  buyer: "Acheteur",
  admin: "Admin",
};

export const listingStatusLabels: Record<ListingStatus, string> = {
  open: "Ouverte",
  reserved: "Reservee",
  collected: "Collectee",
  closed: "Fermee",
};

export const offerStatusLabels: Record<OfferStatus, string> = {
  pending: "En attente",
  accepted: "Acceptee",
  rejected: "Refusee",
  withdrawn: "Retiree",
};

export const collectionStatusLabels: Record<CollectionStatus, string> = {
  pending: "A planifier",
  scheduled: "Planifiee",
  collected: "Collectee",
};

export const batchStatusLabels: Record<BatchStatus, string> = {
  planned: "Planifie",
  in_progress: "En cours",
  completed: "Termine",
};

export const productClassLabels: Record<ProductClass, string> = {
  compost: "Compost",
  amendment: "Amendement",
  fertilizer: "Fertilisant",
};

export const orderStatusLabels: Record<OrderStatus, string> = {
  placed: "Passee",
  confirmed: "Confirmee",
  delivered: "Livree",
  cancelled: "Annulee",
};

export const disposalLabels: Record<DisposalMethod, string> = {
  burned: "Brule",
  dumped: "Jete en decharge",
  spread: "Epandu au champ",
  other: "Autre",
  unknown: "Je ne sais pas",
};

export const disposalHelp: Record<DisposalMethod, string> = {
  burned: "Compte comme dechet detourne",
  dumped: "Compte comme dechet detourne",
  spread: "Deja valorise : non compte comme detourne",
  other: "Non compte comme detourne",
  unknown: "Non compte comme detourne",
};

export const stageLabels: Record<CropStage, string> = {
  planting: "Plantation",
  vegetative: "Croissance vegetative",
  flowering: "Floraison",
  fruiting: "Fructification",
  post_harvest: "Apres recolte",
};

export const irrigationLabels: Record<Irrigation, string> = {
  drip: "Goutte a goutte",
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
  drying: "Sechage",
};

export const breakdownLabels: Record<string, string> = {
  type: "Type de matiere",
  quantity: "Quantite",
  distance: "Distance",
  timing: "Disponibilite",
};

// --------------------------------------------------------------------------
// Repeated warnings — the product discipline of SRS 1.2, 6 and 13
// --------------------------------------------------------------------------
export const notices = {
  ai: "Suggestion a verifier",
  aiLong:
    "L'IA suggere, le code calcule, le laboratoire confirme. Une photo ne determine ni la composition chimique, ni l'humidite, ni la securite sanitaire.",
  indicative: "Indicatif",
  indicativeLong:
    "Donnee de reference sans source verifiee : affichee a titre indicatif (regle 13.10).",
  noDose:
    "Aucune dose d'application n'est fournie : suivez l'etiquette du produit et demandez l'avis d'un agronome.",
  labRequired: "Analyse de laboratoire requise",
  declarative:
    "Le mode d'elimination est declaratif : l'indicateur « dechet detourne » ne le verifie pas (regle 13.14).",
};

// --------------------------------------------------------------------------
// Public site
// --------------------------------------------------------------------------
export const site = {
  nav: {
    home: "Accueil",
    howItWorks: "Comment ca marche",
    about: "A propos",
    login: "Connexion",
    register: "Commencer",
    dashboard: "Mon espace",
    openMenu: "Ouvrir le menu",
  },
  hero: {
    eyebrow: "Agritech circulaire algerienne",
    title: "Transformer les dechets agricoles en nouvelles opportunites",
    text: `${brand.name} relie les agriculteurs qui ont des residus, les entreprises qui savent les transformer et les agriculteurs qui ont besoin de sols vivants. Un seul circuit, trois roles, chaque lot tracable.`,
    primary: "Commencer",
    secondary: "Comment ca marche",
  },
  /**
   * The search card over the hero. It is a teaser, not a search: the public
   * site carries no catalogue, so submitting it opens the sign-up — or the
   * visitor's own dashboard, where the real search lives.
   */
  search: {
    wasteTab: "Dechets agricoles",
    fertTab: "Fertilisants",
    wastePlaceholder: "Palmes de dattier, grignons d'olive, fumier...",
    fertPlaceholder: "Compost, amendement, fertilisant...",
    wilaya: "Wilaya",
    wilayaAll: "Toutes les wilayas",
    submit: "Rechercher",
    note: "Apercu : la recherche complete s'ouvre dans votre espace.",
  },
  loop: {
    eyebrow: "Le circuit",
    title: "Un cycle, trois acteurs",
    text: "Du residu brule au sol fertile, sans sortir de la region.",
    steps: [
      {
        title: "L'agriculteur vend ses residus",
        text: "Palmes de dattier, grignons d'olive, fumier : il publie ce qu'il a, au lieu de le bruler.",
      },
      {
        title: "L'entreprise transforme la matiere",
        text: "Une entreprise proche achete la matiere, compose son melange et produit un lot identifie.",
      },
      {
        title: "L'agriculteur achete local",
        text: "Un autre agriculteur achete le produit fini, avec sa composition et son passeport de lot.",
      },
    ],
  },
  roles: {
    eyebrow: "Trois roles",
    title: "Ou vous situez-vous ?",
    text: "Choisissez votre role : votre espace est pret.",
    cta: "Commencer",
    items: [
      {
        role: "supplier" as UserRole,
        title: "Je vends mes residus",
        text: "Publiez vos palmes, grignons ou fumier, recevez des offres d'entreprises proches et suivez la collecte.",
      },
      {
        role: "company" as UserRole,
        title: "Je transforme la matiere",
        text: "Trouvez la matiere compatible autour de vous, composez vos lots et publiez vos produits.",
      },
      {
        role: "buyer" as UserRole,
        title: "J'achete du fertilisant",
        text: "Decrivez votre culture et votre sol, recevez une recommandation expliquee, commandez local.",
      },
    ],
  },
  /**
   * The two showcases. Every card is marked "Apercu" and carries no name, no
   * price and no identifier: these are illustrations of what the platform
   * holds, not listings. The real ones live behind the sign-in.
   */
  preview: "Apercu",
  previewCta: `Voir sur ${brand.name}`,
  waste: {
    title: "Dechets agricoles",
    cta: "Voir toutes les annonces",
    supplierLabel: "Fournisseur",
    items: [
      {
        category: "Palmes de dattier",
        title: "Palmes seches de taille",
        wilaya: "Biskra",
        quantityKg: 4000,
        supplier: "Exploitation phoenicicole",
      },
      {
        category: "Grignons d'olive",
        title: "Grignons de trituration",
        wilaya: "Bejaia",
        quantityKg: 6000,
        supplier: "Huilerie cooperative",
      },
      {
        category: "Fumier bovin",
        title: "Fumier d'etable composte",
        wilaya: "Setif",
        quantityKg: 4500,
        supplier: "Elevage laitier",
      },
      {
        category: "Paille de ble",
        title: "Bottes de paille de ble",
        wilaya: "Tiaret",
        quantityKg: 7000,
        supplier: "Exploitation cerealiere",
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
        wilaya: "Bejaia",
        quantityKg: 12000,
        producer: "Unite de valorisation",
      },
      {
        category: "Fertilisant",
        title: "Melange organo-mineral",
        wilaya: "Setif",
        quantityKg: 8000,
        producer: "Unite de melange",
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
      "Totaux anonymises de GET /impact/national : les wilayas de moins de trois contributeurs ne sont pas comptees.",
    pilotLabel: "Objectifs du pilote",
    pilotNote:
      "Objectifs du projet pilote, non encore atteints : aucun chiffre n'est encore mesure.",
    loading: "Chargement des chiffres...",
    real: {
      valorised: "Dechets valorises",
      diverted: "Dechets detournes du brulage",
      wilayas: "Wilayas actives",
      categories: "Categories valorisees",
    },
    pilot: [
      { value: "12 400 t", label: "Dechets agricoles a valoriser" },
      { value: "7 800 t", label: "Fertilisants a produire" },
      { value: "2 350", label: "Agriculteurs a raccorder" },
      { value: "15", label: "Wilayas couvertes" },
    ],
  },
  cta: {
    title: "Construisons ensemble une agriculture plus circulaire",
    text: "Fournisseur, transformateur ou acheteur : votre espace est pret.",
    button: `Rejoindre ${brand.name}`,
  },
  footer: {
    text: `${brand.name} construit l'economie circulaire agricole algerienne : des residus de ferme aux fertilisants locaux.`,
    legal: `${brand.name} — prototype, donnees de demonstration`,
    specNote: "Les valeurs de reference sans source verifiee sont affichees comme indicatives.",
  },
};

export const about = {
  eyebrow: "A propos",
  title: "Faire pousser l'economie circulaire algerienne",
  text: `${brand.name} est une plateforme algerienne qui transforme les dechets agricoles en nouvelle valeur pour les agriculteurs, les entreprises et les sols.`,
  missionTitle: "Notre mission",
  mission:
    "Chaque annee, les fermes algeriennes produisent de grandes quantites de palmes de dattier, de grignons d'olive et de fumier. Une large part est perdue. Nous relions ceux qui detiennent ces ressources a ceux qui savent les transformer, et aux agriculteurs qui ont besoin de sols plus vivants.",
  values: [
    {
      title: "Le local d'abord",
      text: "Les residus d'une wilaya deviennent le fertilisant du champ voisin : moins d'importations, des trajets plus courts.",
    },
    {
      title: "Des donnees honnetes",
      text: "Nous affichons la composition declaree au laboratoire et signalons tout ce qui n'est pas encore verifie.",
    },
    {
      title: "Une valeur juste",
      text: "Les agriculteurs gagnent sur des residus qui finissaient brules ou jetes.",
    },
  ],
  scopeTitle: `Ce que ${brand.name} ne pretend pas faire`,
  scope: `${brand.name} contribue a la diversification economique et a la gestion durable des ressources. Elle ne resout pas la dependance aux hydrocarbures, et ne remplace pas une analyse de laboratoire.`,
};

export const howItWorks = {
  eyebrow: "Comment ca marche",
  title: "Du residu au sol fertile",
  text: "Sept etapes, trois roles, un lot tracable de bout en bout.",
  journey: [
    {
      title: "1. Publier le residu",
      text: "L'agriculteur photographie sa matiere. L'IA propose une categorie et un etat visible ; il corrige si besoin, declare la quantite en kg, son prix en DZD par kg et le mode d'elimination actuel, puis publie.",
    },
    {
      title: "2. Trouver la matiere",
      text: "Le moteur de correspondance classe les annonces selon les criteres de l'entreprise : categories acceptees, quantite minimale, distance maximale. Chaque score est detaille et le cout de transport estime.",
    },
    {
      title: "3. Acheter et collecter",
      text: "L'entreprise fait une offre, l'agriculteur accepte, la collecte passe de « a planifier » a « planifiee » puis « collectee ». Les autres offres sont refusees automatiquement.",
    },
    {
      title: "4. Produire un lot",
      text: "L'entreprise simule son melange (rapport C/N, humidite, alertes), cree le lot — code DZ-AAAA-NNN — et enregistre ses etapes de transformation.",
    },
    {
      title: "5. Faire verifier la qualite",
      text: "Le produit est publie avec sa composition et le PV du laboratoire. Il reste « en attente de verification » jusqu'a validation par un administrateur.",
    },
    {
      title: "6. Recommander, puis commander",
      text: "L'agriculteur acheteur decrit sa culture et son sol. Il recoit un classement explique — raisons pour, raisons contre — et commande ; le total est toujours recalcule par le serveur.",
    },
    {
      title: "7. Lire le passeport",
      text: "Le QR code du lot ouvre un passeport public : origine, collecte, transformation, qualite, destination. Et la contribution environnementale de la transaction.",
    },
  ],
  aiTitle: "Une IA qui assiste, des personnes qui decident",
  aiText:
    "Nos moteurs proposent des categories, des correspondances et des produits. Ils ne remplacent jamais une analyse de laboratoire : composition, humidite et securite viennent d'un PV verifie.",
};

// --------------------------------------------------------------------------
// Authentication
// --------------------------------------------------------------------------
export const auth = {
  quote: "« A la ferme, rien ne se perd : tout se transforme. »",
  login: {
    title: "Content de vous revoir",
    text: `Connectez-vous a votre espace ${brand.name}.`,
    email: "Adresse e-mail",
    password: "Mot de passe",
    submit: "Se connecter",
    pending: "Connexion...",
    noAccount: "Pas encore de compte ?",
    createAccount: "Creer un compte",
    success: `Bienvenue sur ${brand.name}.`,
  },
  register: {
    stepRole: { title: "Choisissez votre role", text: "Comment participez-vous au circuit ?" },
    stepAccount: { title: "Creez votre compte", text: "Quelques informations pour commencer." },
    stepCompany: {
      title: "Vos criteres d'approvisionnement",
      text: "Ils servent au moteur de correspondance : seules les annonces qui les respectent vous seront proposees.",
    },
    fullName: "Nom complet",
    companyName: "Raison sociale",
    email: "Adresse e-mail",
    phone: "Telephone",
    password: "Mot de passe",
    passwordHint: "8 caracteres minimum",
    wilaya: "Wilaya",
    wilayaPlaceholder: "Choisir une wilaya",
    acceptedCategories: "Categories de matiere acceptees",
    acceptedCategoriesHint: "Au moins une : le moteur ne proposera que celles-la.",
    minQty: "Quantite minimale par annonce (kg)",
    maxDistance: "Distance maximale (km)",
    capacity: "Capacite de traitement (kg / mois)",
    back: "Retour",
    continue: "Continuer",
    submit: "Creer mon compte",
    pending: "Creation...",
    haveAccount: "Vous avez deja un compte ?",
    success: `Compte cree. Bienvenue sur ${brand.name}.`,
    needCategory: "Choisissez au moins une categorie de matiere.",
  },
  guard: {
    checking: "Verification de votre session...",
    wrongRole: "Cette page est reservee a un autre role.",
    expired: "Votre session a expire. Reconnectez-vous.",
  },
  logout: "Se deconnecter",
  loggedOut: "Vous etes deconnecte.",
};

// --------------------------------------------------------------------------
// Shared dashboard vocabulary
// --------------------------------------------------------------------------
export const ui = {
  loading: "Chargement...",
  saving: "Enregistrement...",
  retry: "Reessayer",
  cancel: "Annuler",
  confirm: "Confirmer",
  close: "Fermer",
  save: "Enregistrer",
  search: "Rechercher",
  filters: "Filtres",
  reset: "Reinitialiser",
  all: "Tout",
  allWilayas: "Toutes les wilayas",
  allCategories: "Toutes les categories",
  allStatuses: "Tous les statuts",
  allClasses: "Toutes les classes",
  allCrops: "Toutes les cultures",
  edit: "Modifier",
  none: "Aucun",
  unknown: "Non renseigne",
  optional: "facultatif",
  page: "Page",
  previous: "Precedent",
  next: "Suivant",
  results: (total: number) => `${total} resultat${total === 1 ? "" : "s"}`,
  errorTitle: "Cette information n'a pas pu etre chargee",
  backToSite: "Retour au site",
  myAccount: "Mon compte",
  whatToDo: "Que faire maintenant",
  recentActivity: "Activite recente",
  overview: "Tableau de bord",
};

/** The two pages the router shows when nothing else can be shown. */
export const errorPages = {
  notFound: {
    code: "404",
    title: "Page introuvable",
    text: "Cette page n'existe pas ou a ete deplacee.",
    cta: "Retour a l'accueil",
  },
  crash: {
    title: "Cette page ne s'est pas chargee",
    text: "Une erreur est survenue de notre cote. Reessayez ou revenez a l'accueil.",
    retry: "Reessayer",
    home: "Retour a l'accueil",
  },
};

/** Short labels reused by every card, table and detail panel. */
export const fields = {
  category: "Categorie",
  quantity: "Quantite",
  price: "Prix",
  unitPrice: "Prix unitaire",
  total: "Total",
  wilaya: "Wilaya",
  status: "Statut",
  date: "Date",
  distance: "Distance",
  supplier: "Fournisseur",
  company: "Entreprise",
  stock: "Stock",
  score: "Score",
  process: "Procede",
  batch: "Lot",
  product: "Produit",
  availableFrom: "Disponible a partir du",
  disposal: "Elimination declaree",
  collection: "Collecte",
  createdAt: "Publiee le",
};

export const account = {
  title: "Mon compte",
  subtitle: "Vos coordonnees et, pour une entreprise, vos criteres d'approvisionnement.",
  identity: "Identite",
  fullName: "Nom complet",
  phone: "Telephone",
  email: "Adresse e-mail",
  emailHint: "L'adresse de connexion ne peut pas etre modifiee.",
  role: "Role",
  wilaya: "Wilaya",
  position: "Position",
  positionHint:
    "Utilisee pour calculer les distances. Par defaut, le centre de votre wilaya est utilise.",
  useMyPosition: "Utiliser ma position actuelle",
  clearPosition: "Effacer la position",
  saved: "Compte mis a jour.",
  criteria: "Criteres d'approvisionnement",
  criteriaReadOnly:
    "Ces criteres sont definis a l'inscription. Le backend n'expose pas encore de route pour les modifier.",
  acceptedCategories: "Categories acceptees",
  minQty: "Quantite minimale",
  maxDistance: "Distance maximale",
  capacity: "Capacite mensuelle",
};

export const dash = {
  nav: {
    supplier: {
      home: "Tableau de bord",
      newListing: "Nouvelle annonce",
      listings: "Mes annonces",
      offers: "Offres recues",
      impact: "Mon impact",
    },
    company: {
      home: "Tableau de bord",
      matches: "Correspondances",
      marketplace: "Matiere disponible",
      offers: "Mes offres",
      production: "Production",
      products: "Mes produits",
      orders: "Commandes recues",
      impact: "Impact",
    },
    buyer: {
      home: "Tableau de bord",
      soil: "Mon sol",
      advisor: "Conseiller",
      catalog: "Catalogue",
      orders: "Mes commandes",
    },
    admin: {
      home: "Statistiques",
      users: "Utilisateurs",
      lab: "PV de laboratoire",
    },
  },
};

// --------------------------------------------------------------------------
// Supplier (5.2)
// --------------------------------------------------------------------------
export const supplier = {
  home: {
    title: (name: string) => `Salam, ${name}`,
    subtitle: "Voici l'etat de vos residus cette semaine.",
    openListings: "Annonces ouvertes",
    pendingOffers: "Offres en attente",
    earned: "Montant accepte",
    earnedHint: "Offres acceptees, toutes collectes confondues",
    collections: "Collectes en cours",
    nextSteps: {
      publish: {
        title: "Publiez votre premiere annonce",
        text: "Une photo, une quantite, un prix : les entreprises proches la verront immediatement.",
        cta: "Nouvelle annonce",
      },
      answer: {
        title: (n: number) =>
          `${n} offre${n === 1 ? "" : "s"} attend${n === 1 ? "" : "ent"} votre reponse`,
        text: "Accepter une offre reserve l'annonce et refuse automatiquement les autres.",
        cta: "Voir les offres",
      },
      collection: {
        title: "Une collecte est en cours",
        text: "Suivez son avancement : a planifier, planifiee, collectee.",
        cta: "Suivre la collecte",
      },
      allGood: {
        title: "Tout est a jour",
        text: "Publiez une nouvelle annonce des que vous avez de la matiere disponible.",
        cta: "Nouvelle annonce",
      },
    },
  },
  create: {
    title: "Nouvelle annonce",
    subtitle: "Trois etapes : la photo, la suggestion de l'IA, votre annonce.",
    steps: ["Photo", "Suggestion IA", "Annonce"],
    step1: {
      title: "1 · Photographiez votre matiere",
      text: "Prenez la photo au plus pres du tas, en pleine lumiere.",
      pick: "Appuyez pour prendre une photo",
      pickHint: "JPEG, PNG ou WebP · 5 Mo maximum",
      change: "Changer la photo",
      analysing: "Analyse de la photo...",
      skip: "Continuer sans photo",
      tooLarge: "Image trop lourde : 5 Mo maximum.",
      badType: "Format non accepte : JPEG, PNG ou WebP.",
    },
    step2: {
      title: "2 · Ce que l'IA a vu",
      category: "Categorie proposee",
      confidence: "Confiance",
      condition: "Etat visible",
      contamination: "Contamination visible",
      pathways: "Voies de valorisation possibles",
      unavailable: "L'IA n'a pas pu analyser la photo",
      unavailableText:
        "Ce n'est pas bloquant : choisissez vous-meme la categorie a l'etape suivante.",
      accept: "Utiliser cette suggestion",
      ignore: "Choisir moi-meme",
    },
    step3: {
      title: "3 · Votre annonce",
      category: "Categorie",
      categoryHint: "Vous pouvez corriger la suggestion de l'IA.",
      quantity: "Quantite (kg)",
      price: "Prix demande (DZD / kg)",
      total: "Total demande",
      wilaya: "Wilaya",
      position: "Position",
      positionHint:
        "Par defaut, le centre de votre wilaya. Une position precise ameliore le calcul des distances.",
      useMyPosition: "Utiliser ma position actuelle",
      positionSet: (lat: number, lng: number) => `Position : ${lat.toFixed(4)}, ${lng.toFixed(4)}`,
      geolocationFailed: "Position indisponible : le centre de la wilaya sera utilise.",
      availableFrom: "Disponible a partir du",
      description: "Description",
      descriptionHint: "Variete, etat, conditions d'acces pour le camion...",
      disposal: `Aujourd'hui, sans ${brand.name}, cette matiere serait :`,
      disposalHint: notices.declarative,
      submit: "Publier l'annonce",
      pending: "Publication...",
      success: "Annonce publiee.",
    },
  },
  listings: {
    title: "Mes annonces",
    subtitle: "Modifiez une annonce ouverte, suivez celles qui sont reservees.",
    empty: {
      title: "Aucune annonce pour le moment",
      text: "Publiez votre premiere annonce : une photo et une quantite suffisent.",
      cta: "Nouvelle annonce",
    },
    offersCount: (n: number) => `${n} offre${n === 1 ? "" : "s"}`,
    edit: "Modifier",
    editTitle: "Modifier l'annonce",
    close: "Fermer l'annonce",
    closeTitle: "Fermer cette annonce ?",
    closeText:
      "Fermer l'annonce la retire de la recherche. Les offres en attente resteront visibles.",
    lockedHint: "Annonce reservee : la quantite et le prix ne sont plus modifiables.",
    updated: "Annonce mise a jour.",
  },
  offers: {
    title: "Offres recues",
    subtitle: "Accepter une offre reserve l'annonce et refuse les autres.",
    empty: {
      title: "Aucune offre pour le moment",
      text: "Les entreprises voient vos annonces ouvertes. Une annonce bien decrite recoit plus d'offres.",
      cta: "Voir mes annonces",
    },
    accept: "Accepter",
    reject: "Refuser",
    acceptTitle: "Accepter cette offre ?",
    acceptText: (total: string, company: string) =>
      `${company} vous achete ce lot pour ${total}. L'annonce passe en « reservee » et les autres offres en attente seront refusees. C'est definitif.`,
    rejectTitle: "Refuser cette offre ?",
    rejectText: "L'entreprise en sera informee. Votre annonce reste ouverte aux autres offres.",
    accepted: "Offre acceptee. La collecte peut etre planifiee.",
    rejected: "Offre refusee.",
    collection: "Collecte",
    collectionTitle: "Suivi des collectes",
    collectionEmpty: "Aucune collecte en cours.",
    markCollected: "Confirmer la collecte",
    markCollectedTitle: "Confirmer que la matiere a ete collectee ?",
    markCollectedText:
      "Le suivi de collecte avance dans un seul sens : apres « collectee », aucun retour n'est possible.",
    collectionUpdated: "Suivi de collecte mis a jour.",
  },
  impact: {
    title: "Mon impact",
    subtitle: "Calcule uniquement sur les transactions collectees et utilisees dans un lot.",
  },
};

// --------------------------------------------------------------------------
// Company (5.3)
// --------------------------------------------------------------------------
export const company = {
  home: {
    subtitle: (wilaya: string) => `Unite de transformation · ${wilaya}`,
    newMatches: "Nouvelles correspondances",
    activeBatches: "Lots en cours",
    stock: "Stock de produits",
    ordersToHandle: "Commandes a traiter",
    nextSteps: {
      criteria: {
        title: "Completez vos criteres",
        text: "Sans categories acceptees, quantite minimale et distance maximale, le moteur ne peut rien proposer.",
        cta: "Mon compte",
      },
      match: {
        title: (n: number) =>
          `${n} annonce${n === 1 ? "" : "s"} correspond${n === 1 ? "" : "ent"} a vos criteres`,
        text: "Faites une offre sur celle qui vous convient : prix au kg, message, et c'est parti.",
        cta: "Voir les correspondances",
      },
      collect: {
        title: "Une collecte attend d'etre planifiee",
        text: "Faites avancer le suivi : a planifier, planifiee, collectee.",
        cta: "Mes offres",
      },
      batch: {
        title: "Transformez la matiere collectee",
        text: "Simulez le melange, puis creez le lot avec son code DZ-AAAA-NNN.",
        cta: "Production",
      },
      publish: {
        title: "Publiez un produit",
        text: "Un lot termine peut devenir un produit avec sa composition et son PV de laboratoire.",
        cta: "Mes produits",
      },
      orders: {
        title: (n: number) => `${n} commande${n === 1 ? "" : "s"} a confirmer`,
        text: "Le stock est engage a la confirmation, et restitue en cas d'annulation.",
        cta: "Commandes recues",
      },
    },
  },
  matches: {
    title: "Correspondances",
    subtitle:
      "Classement indicatif : seules les annonces qui respectent vos criteres apparaissent.",
    criteriaTitle: "Vos criteres",
    parametersTitle: "Parametres du calcul",
    noPosition:
      "Votre position n'est pas renseignee : les distances ne peuvent pas etre calculees. Ajoutez-la dans Mon compte.",
    missingCriteria: {
      title: "Vos criteres ne sont pas renseignes",
      text: "Le moteur a besoin de vos categories acceptees, de votre quantite minimale et de votre distance maximale.",
      cta: "Mon compte",
    },
    empty: {
      title: "Aucune annonce ne correspond",
      text: "Aucune annonce ouverte ne respecte vos criteres aujourd'hui. Elargissez votre rayon ou consultez toute la matiere disponible.",
      cta: "Matiere disponible",
    },
    score: "Score",
    distance: "Distance",
    transport: "Transport estime",
    quantity: "Quantite",
    offer: "Faire une offre",
    radarTitle: "Radar des gisements",
    radarSubtitle: "Regroupement par distance : les zones ou plusieurs annonces se concentrent.",
    radarRadius: "Rayon de regroupement (km)",
    radarEmpty: "Aucun gisement a regrouper pour l'instant.",
    clusterListings: (n: number) => `${n} annonce${n === 1 ? "" : "s"}`,
  },
  marketplace: {
    title: "Matiere disponible",
    subtitle: "Toutes les annonces ouvertes, avec ou sans vos criteres.",
    category: "Categorie",
    wilaya: "Wilaya",
    minQty: "Quantite minimale (kg)",
    radius: "Rayon autour de moi (km)",
    radiusHint: "Necessite votre position dans Mon compte.",
    empty: {
      title: "Aucune annonce trouvee",
      text: "Modifiez vos filtres ou revenez plus tard : les agriculteurs publient en continu.",
    },
  },
  offer: {
    title: "Faire une offre",
    listing: "Annonce",
    askingPrice: "Prix demande",
    yourPrice: "Votre prix (DZD / kg)",
    total: "Total de votre offre",
    message: "Message",
    messageHint: "Conditions d'enlevement, delai, moyen de transport...",
    submit: "Envoyer l'offre",
    pending: "Envoi...",
    success: "Offre envoyee.",
  },
  offers: {
    title: "Mes offres",
    subtitle: "Suivez vos offres et faites avancer les collectes.",
    empty: {
      title: "Aucune offre envoyee",
      text: "Commencez par les correspondances : elles respectent deja vos criteres.",
      cta: "Voir les correspondances",
    },
    withdraw: "Retirer",
    withdrawTitle: "Retirer cette offre ?",
    withdrawText: "L'agriculteur ne pourra plus l'accepter.",
    withdrawn: "Offre retiree.",
    schedule: "Planifier la collecte",
    markCollected: "Marquer comme collectee",
    collectedTitle: "Confirmer la collecte ?",
    collectedText:
      "Le suivi avance dans un seul sens. La matiere devient utilisable dans un lot de production.",
    impact: "Voir l'impact",
  },
  production: {
    title: "Production",
    subtitle: "Simulez le melange, creez le lot, enregistrez les etapes.",
    plannerTitle: "Simulateur de melange",
    plannerSubtitle:
      "Resultats indicatifs, calcules sur des valeurs de reference : le laboratoire confirme.",
    processType: "Procede",
    processHint:
      "Seul le compostage dispose de plages cibles de reference. Pour les autres procedes, le simulateur calcule le C/N et l'humidite sans les comparer a une cible.",
    inputs: "Matieres",
    addPurchased: "Ajouter une matiere achetee",
    addManual: "Ajouter une matiere a la main",
    purchased: "Achetee",
    manual: "Saisie manuelle",
    manualHint: "Matiere hors plateforme : le lot la signale comme saisie manuelle.",
    noPurchased:
      "Aucune matiere collectee disponible. Une annonce doit avoir ete achetee et collectee pour entrer dans un lot.",
    quantity: "Quantite (kg)",
    moisture: "Humidite (%)",
    moistureHint: "Laissez vide pour utiliser la valeur de reference de la categorie.",
    contamination: "Contamination visible",
    remove: "Retirer",
    simulate: "Simuler le melange",
    cn: "Rapport C/N",
    moistureResult: "Humidite",
    targets: "Cibles du procede",
    warnings: "Alertes",
    suggestions: "Suggestions",
    assumptions: "Hypotheses de calcul",
    blocked:
      "Calcul bloque : une matiere est inconnue ou presente une contamination visible. Une verification humaine est necessaire (regle 13.6).",
    create: "Creer le lot",
    created: (code: string) => `Lot ${code} cree.`,
    batchesTitle: "Mes lots",
    batchesEmpty: {
      title: "Aucun lot pour l'instant",
      text: "Simulez d'abord votre melange, puis creez le lot : il recevra un code DZ-AAAA-NNN.",
    },
    totalQuantity: "Quantite totale",
    open: "Ouvrir",
  },
  batch: {
    title: (code: string) => `Lot ${code}`,
    subtitle: "Matieres, etapes et avancement du lot.",
    inputs: "Matieres du lot",
    origin: "Origine",
    records: "Etapes enregistrees",
    recordsEmpty: "Aucune etape enregistree.",
    addRecord: "Enregistrer une etape",
    step: "Etape",
    stepPlaceholder: "Mise en andain, retournement, arrosage...",
    notes: "Notes",
    recordAdded: "Etape enregistree.",
    toInProgress: "Demarrer la transformation",
    toCompleted: "Marquer comme termine",
    statusChanged: "Statut du lot mis a jour.",
    forwardOnly: "Le statut d'un lot avance dans un seul sens.",
    completedHint: "Un lot termine peut devenir un produit.",
    publishProduct: "Publier un produit",
  },
  products: {
    title: "Mes produits",
    subtitle: "Prix, stock et etat de verification du laboratoire.",
    empty: {
      title: "Aucun produit publie",
      text: "Terminez un lot, puis publiez-le avec sa composition et son PV de laboratoire.",
      cta: "Production",
    },
    publishTitle: "Publier un produit",
    publishSubtitle: "A partir d'un lot termine, avec sa composition et son PV de laboratoire.",
    batch: "Lot",
    batchPlaceholder: "Choisir un lot termine",
    noCompletedBatch: "Aucun lot termine disponible.",
    name: "Nom du produit",
    productClass: "Classe",
    classHint: "Un amendement ameliore le sol ; il ne remplace pas un engrais NPK.",
    price: "Prix (DZD / kg)",
    stock: "Stock (kg)",
    composition: "Composition declaree au laboratoire",
    n: "Azote N (%)",
    p: "Phosphore P (%)",
    k: "Potassium K (%)",
    om: "Matiere organique (%)",
    ph: "pH",
    ec: "Conductivite (dS/m)",
    labName: "Laboratoire",
    labReport: "PV de laboratoire (PDF)",
    labReportHint: "PDF, 10 Mo maximum.",
    publish: "Publier le produit",
    published: "Produit publie. Il reste non verifie jusqu'a validation par un administrateur.",
    editTitle: "Modifier le produit",
    priceAndStock: "Prix et stock",
    updated: "Produit mis a jour.",
    passport: "Passeport du lot",
  },
  orders: {
    title: "Commandes recues",
    subtitle: "Le stock est engage a la confirmation et restitue en cas d'annulation.",
    empty: {
      title: "Aucune commande",
      text: "Vos produits verifies apparaissent dans le conseiller des acheteurs.",
      cta: "Mes produits",
    },
    confirm: "Confirmer",
    deliver: "Marquer livree",
    cancel: "Annuler",
    confirmTitle: "Confirmer cette commande ?",
    confirmText: "Le stock du produit sera engage immediatement.",
    deliverTitle: "Marquer cette commande comme livree ?",
    deliverText: "Cette etape est definitive.",
    cancelTitle: "Annuler cette commande ?",
    cancelText: "Le stock engage sera restitue.",
    updated: "Commande mise a jour.",
    buyerWilaya: "Destination",
  },
  impact: {
    title: "Impact",
    subtitle: "Calcule uniquement sur les transactions collectees et utilisees dans un lot.",
    transactions: "Transactions",
    valorised: "Dechets valorises",
    diverted: "Dechets detournes",
    co2: "Emissions de transport",
    nationalTitle: "Contribution nationale",
    nationalEmpty:
      "Aucune wilaya ne peut etre affichee : la regle 13.12 masque toute wilaya comptant moins de 3 contributeurs.",
    nationalHidden: (n: number) =>
      `${n} wilaya${n === 1 ? "" : "s"} masquee${n === 1 ? "" : "s"} : moins de 3 contributeurs (regle 13.12).`,
    regionalTitle: "Ressources par wilaya",
    regionalSubtitle: "Agregation des annonces de la plateforme, par wilaya et par categorie.",
    reportTitle: (id: number) => `Rapport d'impact · offre ${id}`,
    substitution: "Substitution d'engrais",
    noSubstitution:
      "Substitution non calculee : elle n'est affichee que si la composition du produit est verifiee par un laboratoire.",
    transportFactor: "Facteur d'emission",
  },
};

// --------------------------------------------------------------------------
// Buyer (5.4)
// --------------------------------------------------------------------------
export const buyer = {
  home: {
    subtitle: "Votre sol, vos recommandations, vos commandes.",
    soilTitle: "Mon sol",
    soilEmpty: "Sol non renseigne",
    topPick: "Meilleure recommandation",
    orders: "Mes commandes",
    spent: "Total commande",
    nextSteps: {
      soil: {
        title: "Decrivez votre sol",
        text: "pH, salinite, matiere organique : chaque valeur connue affine la recommandation. Tout est facultatif.",
        cta: "Mon sol",
      },
      advise: {
        title: "Demandez une recommandation",
        text: "Choisissez votre culture : vous recevrez un classement explique, raisons pour et raisons contre.",
        cta: "Conseiller",
      },
      order: {
        title: "Commandez votre fertilisant",
        text: "Le total est toujours recalcule par le serveur, au prix du jour.",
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
    ec: "Salinite (dS/m)",
    ecHint: "Conductivite electrique de l'extrait.",
    om: "Matiere organique (%)",
    texture: "Texture",
    fromLab: "Ces valeurs viennent d'une analyse de laboratoire",
    fromLabHint:
      "Sans analyse, elles sont traitees comme declaratives et la recommandation le signale.",
    saved: "Profil de sol enregistre.",
    lastUpdate: (date: string) => `Derniere mise a jour : ${date}`,
  },
  advisor: {
    title: "Conseiller fertilisant",
    subtitle: "Un classement explique, base sur votre culture et votre sol.",
    crop: "Culture",
    cropPlaceholder: "Choisir une culture",
    wilaya: "Wilaya",
    stage: "Stade",
    irrigation: "Irrigation",
    useMySoil: "Utiliser mon profil de sol",
    soilMissing: "Aucun profil de sol enregistre.",
    soilLink: "Renseigner mon sol",
    submit: "Demander une recommandation",
    pending: "Analyse...",
    reasonsFor: "Raisons pour",
    reasonsAgainst: "Points d'attention",
    flags: "Signalements",
    verified: "Composition verifiee",
    unverified: "En attente de verification",
    order: "Commander",
    details: "Fiche produit",
    empty: {
      title: "Aucune recommandation",
      text: "Aucun produit ne convient a cette culture pour l'instant. Consultez le catalogue complet.",
      cta: "Catalogue",
    },
  },
  catalog: {
    title: "Catalogue",
    subtitle: "Les produits publies par les entreprises de transformation.",
    productClass: "Classe",
    wilaya: "Wilaya",
    crop: "Culture",
    maxPrice: "Prix maximum (DZD / kg)",
    compare: "Comparer",
    comparing: (n: number) => `Comparer (${n})`,
    compareTitle: "Comparaison",
    compareHint: "Selectionnez 2 ou 3 produits.",
    compareFull: "Comparaison limitee a 3 produits.",
    clearCompare: "Vider la comparaison",
    empty: {
      title: "Aucun produit trouve",
      text: "Modifiez vos filtres : les entreprises publient au fil de leurs lots.",
    },
    stock: "Stock",
    producer: "Producteur",
  },
  product: {
    title: "Fiche produit",
    composition: "Composition",
    lab: "Laboratoire",
    verifiedAt: (date: string) => `Verifie le ${date}`,
    notVerified: "PV de laboratoire non encore verifie par un administrateur",
    passport: "Passeport du lot",
    passportHint: "Scannez le QR code ou ouvrez le lien : il est public.",
    order: "Commander",
    outOfStock: "Stock epuise",
  },
  order: {
    title: "Commander",
    product: "Produit",
    unitPrice: "Prix unitaire",
    quantity: "Quantite (kg)",
    available: "Stock disponible",
    estimate: "Total estime",
    estimateHint: "Le total definitif est recalcule par le serveur (regle 13.8).",
    submit: "Passer la commande",
    pending: "Envoi...",
    success: (total: string) => `Commande enregistree : ${total}.`,
    tooMuch: "La quantite demandee depasse le stock disponible.",
  },
  orders: {
    title: "Mes commandes",
    subtitle: "Suivez vos commandes et annulez tant qu'elles ne sont pas confirmees.",
    empty: {
      title: "Aucune commande",
      text: "Demandez une recommandation, puis commandez le produit qui convient a votre sol.",
      cta: "Conseiller",
    },
    cancel: "Annuler",
    cancelTitle: "Annuler cette commande ?",
    cancelText: "Vous pourrez la repasser plus tard, si le stock est toujours disponible.",
    cancelled: "Commande annulee.",
    passport: "Passeport",
  },
};

// --------------------------------------------------------------------------
// Admin (5.5)
// --------------------------------------------------------------------------
export const admin = {
  stats: {
    title: "Statistiques",
    subtitle: "Etat de la plateforme.",
    users: "Utilisateurs",
    listings: "Annonces",
    offers: "Offres",
    batches: "Lots",
    products: "Produits",
    orders: "Commandes",
    waste: "Matiere (kg)",
    total: "Total",
  },
  users: {
    title: "Utilisateurs",
    subtitle: "Suspendre ou reactiver un compte.",
    search: "Nom ou e-mail",
    role: "Role",
    status: "Etat",
    active: "Actif",
    suspended: "Suspendu",
    suspend: "Suspendre",
    reactivate: "Reactiver",
    suspendTitle: "Suspendre ce compte ?",
    suspendText: "L'utilisateur ne pourra plus se connecter tant qu'il est suspendu.",
    reactivateTitle: "Reactiver ce compte ?",
    reactivateText: "L'utilisateur pourra se reconnecter immediatement.",
    updated: "Compte mis a jour.",
    empty: { title: "Aucun utilisateur", text: "Aucun compte ne correspond a ces filtres." },
  },
  lab: {
    title: "PV de laboratoire",
    subtitle:
      "Un produit reste non verifie jusqu'a votre validation. La verification debloque la substitution d'engrais dans les rapports d'impact.",
    pending: "En attente de verification",
    verified: "Verifies",
    verify: "Marquer comme verifie",
    unverify: "Retirer la verification",
    verifyTitle: "Marquer ce PV comme verifie ?",
    verifyText:
      "Le produit sera presente comme verifie et les rapports d'impact de son lot seront recalcules.",
    unverifyTitle: "Retirer la verification ?",
    unverifyText:
      "Le produit redeviendra « en attente de verification » et la substitution d'engrais sera retiree des rapports.",
    updated: "Etat du PV mis a jour.",
    empty: { title: "Rien a verifier", text: "Aucun produit n'attend de verification." },
    composition: "Composition declaree",
    passport: "Passeport du lot",
    noReport:
      "L'API n'expose aucun lien vers le PDF du PV : il doit etre obtenu aupres de l'entreprise avant de valider. La composition ci-dessus est celle declaree par l'entreprise.",
  },
};

// --------------------------------------------------------------------------
// Public passport (section 12)
// --------------------------------------------------------------------------
export const passport = {
  eyebrow: "Passeport de lot",
  title: (code: string) => `Lot ${code}`,
  subtitle: "Page publique : aucune donnee personnelle, aucun compte necessaire.",
  stages: {
    origin: "1 · Origine",
    collection: "2 · Collecte",
    transformation: "3 · Transformation",
    quality: "4 · Verification qualite",
    destination: "5 · Destination",
  },
  category: "Categorie",
  wilaya: "Wilaya",
  month: "Mois",
  quantity: "Quantite recue",
  supplier: "Fournisseur",
  masked: "Nom masque a la demande de l'agriculteur",
  company: "Entreprise",
  process: "Procede",
  steps: "Etapes enregistrees",
  noSteps: "Aucune etape enregistree.",
  composition: "Composition",
  labVerified: "PV de laboratoire verifie",
  labUnverified: "PV de laboratoire non verifie",
  destinationWilaya: "Wilaya de destination",
  destinationDate: "Date",
  noDestination: "Pas encore de destination : ce lot n'a pas encore ete commande.",
  qr: "Scannez ce code pour revenir a cette page",
  notFound: {
    title: "Passeport introuvable",
    text: "Ce code de lot n'existe pas, ou le produit n'est plus publie.",
    cta: "Retour a l'accueil",
  },
  copyLink: "Copier le lien",
  linkCopied: "Lien copie.",
};
