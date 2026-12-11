import { PlaceholderSection } from "@/components/placeholder-section";

export default function BuyerHomePage() {
  return (
    <div className="space-y-6">
      <PlaceholderSection
        title="Conseil IA"
        description="Une recommandation de fertilisant selon votre culture, votre sol et votre wilaya."
        todo={[
          "Formulaire culture / surface / type de sol",
          "Appel Gemini via POST /api/v1/ai/recommend",
          "Affichage de la dose conseillee et du produit correspondant",
        ]}
      />
      <PlaceholderSection
        title="Catalogue de fertilisants"
        description="Les produits disponibles pres de chez vous."
        todo={[
          "Liste des produits avec analyse NPK et prix",
          "Filtre par wilaya et par culture cible",
          "Passage de commande",
        ]}
      />
    </div>
  );
}
