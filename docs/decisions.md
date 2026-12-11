# Décisions d'architecture

Les écarts volontaires au SRS v2.0, et pourquoi.

## Rôle unique Agriculteur (vendeur de résidus + acheteur de fertilisant)

**Écart volontaire au SRS v2** — la spécification définit quatre rôles :
`supplier`, `company`, `buyer`, `admin`. L'implémentation en retient trois :
`farmer`, `company`, `admin`.

Le `supplier` (celui qui vend ses résidus agricoles) et le `buyer` (celui qui
achète du fertilisant pour son sol) sont la même personne : une ferme de
Biskra vend ses palmes de dattier **et** achète le compost produit avec. Deux
rôles séparés l'obligeaient à tenir deux comptes, avec deux mots de passe et
deux fois la même fiche d'exploitation, pour décrire une seule exploitation.
C'est la boucle circulaire du projet elle-même : la refuser dans le modèle de
rôles revenait à la nier dans le produit.

Un `farmer` a donc tous les droits que le SRS donne au `supplier` (annonces de
résidus, offres reçues, collecte, impact) **et** tous ceux qu'il donne au
`buyer` (profil de sol, recommandation de fertilisant, catalogue, commandes).
Son tableau de bord est groupé en deux : « Vendre mes résidus » et « Acheter
du fertilisant ».

Rien d'autre ne change : les règles métier, les statuts et les garde-fous du
SRS s'appliquent à l'identique. Les champs de base restent nommés par la
position dans la transaction (`supplier_user_id`, `buyer_user_id`) et non par
le rôle du compte, puisqu'ils décrivent qui vend et qui achète dans *cette*
transaction-là, ce qui reste vrai.

Les anciennes URL `/dashboard/supplier/*` et `/dashboard/buyer/*` redirigent
vers `/dashboard/farmer`.

## Critères d'approvisionnement demandés après l'inscription

Le SRS fait des critères de l'entreprise (catégories acceptées, quantité
minimale, rayon de collecte) une partie de `POST /auth/register`. Ils sont
désormais facultatifs à l'inscription et demandés une fois après la première
connexion, sur `/dashboard/company/onboarding`, via `PATCH /auth/me/company`.

Une entreprise qui n'a pas encore vu une seule annonce ne sait pas quel rayon
de collecte lui convient : lui demander avant produisait des chiffres inventés,
que le moteur de correspondance prenait ensuite au sérieux. « Plus tard » est
une réponse acceptée ; sans critères, le moteur répond 409 avec
`PROFILE_INCOMPLETE`, ce que le tableau de bord présente comme la première
chose à faire.
