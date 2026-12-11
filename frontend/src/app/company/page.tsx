import { PlaceholderSection } from "@/components/placeholder-section";

export default function CompanyHomePage() {
  return (
    <div className="space-y-6">
      <PlaceholderSection
        title="Sourcing des dechets"
        description="Les annonces disponibles autour de vos sites de production."
        todo={[
          "Carte et liste des annonces filtrees par wilaya et categorie",
          "Envoi d'une offre d'achat",
          "Estimation du ratio C/N du melange",
        ]}
      />
      <PlaceholderSection
        title="Lots de production"
        description="Suivi des lots, analyses labo et mise en vente."
        todo={[
          "Creation d'un lot a partir des transactions dechets",
          "Saisie des resultats labo (NPK, pH, metaux lourds)",
          "Publication du produit fertilisant",
        ]}
      />
    </div>
  );
}
