import { PlaceholderSection } from "@/components/placeholder-section";

export default function SupplierHomePage() {
  return (
    <div className="space-y-6">
      <PlaceholderSection
        title="Mes annonces de dechets"
        description="Ici s'afficheront vos lots publies et leur statut."
        todo={[
          "Formulaire de publication (categorie, quantite, wilaya, photos)",
          "Liste des annonces avec statut (ouverte, offre recue, vendue)",
          "Upload des photos vers Supabase Storage",
        ]}
      />
      <PlaceholderSection
        title="Offres recues"
        description="Les propositions d'achat des entreprises de transformation."
        todo={["Tableau des offres (prix au kg, entreprise, distance)", "Accepter / refuser une offre"]}
      />
    </div>
  );
}
