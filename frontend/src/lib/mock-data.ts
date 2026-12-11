// Mock data for the DZ Circular demo. Replace with Lovable Cloud queries later.
import hero from "@/assets/hero.jpg.asset.json";
import olive from "@/assets/olive.jpg.asset.json";
import palm from "@/assets/palm.jpg.asset.json";
import manure from "@/assets/manure.jpg.asset.json";
import veg from "@/assets/veg.jpg.asset.json";
import fert from "@/assets/fert.jpg.asset.json";
import farmer from "@/assets/farmer.jpg.asset.json";

export const images = {
  hero: hero.url,
  olive: olive.url,
  palm: palm.url,
  manure: manure.url,
  veg: veg.url,
  fert: fert.url,
  farmer: farmer.url,
};

export const wilayas = [
  "Biskra", "El Oued", "Ouargla", "Adrar", "Ghardaïa", "Tizi Ouzou", "Béjaïa", "Bouira",
  "Sétif", "Mascara", "Tlemcen", "Blida", "Mitidja (Blida)", "Djelfa", "Médéa", "Chlef", "Oran", "Alger",
];

export type WasteCategory = "Date palm residues" | "Olive waste" | "Animal manure" | "Fruit & vegetable waste";

export type WasteListing = {
  id: string;
  title: string;
  category: WasteCategory;
  wilaya: string;
  quantityTons: number;
  pricePerTon: number;
  image: string;
  supplier: string;
  available: string;
  status: "Available" | "Reserved" | "Collected";
};

export const wasteListings: WasteListing[] = [
  { id: "w1", title: "Deglet Nour palm fronds", category: "Date palm residues", wilaya: "Biskra", quantityTons: 42, pricePerTon: 3500, image: images.palm, supplier: "Ferme Ziban", available: "Now", status: "Available" },
  { id: "w2", title: "Olive pomace (grignons)", category: "Olive waste", wilaya: "Tizi Ouzou", quantityTons: 28, pricePerTon: 4800, image: images.olive, supplier: "Huilerie Djurdjura", available: "Now", status: "Available" },
  { id: "w3", title: "Sheep & cattle manure", category: "Animal manure", wilaya: "Djelfa", quantityTons: 65, pricePerTon: 2900, image: images.manure, supplier: "Élevage Ouled Naïl", available: "In 1 week", status: "Available" },
  { id: "w4", title: "Market fruit & vegetable residues", category: "Fruit & vegetable waste", wilaya: "Blida", quantityTons: 12, pricePerTon: 1800, image: images.veg, supplier: "Coop. Mitidja Verte", available: "Weekly", status: "Reserved" },
  { id: "w5", title: "Unsold date waste (Mech Degla)", category: "Date palm residues", wilaya: "El Oued", quantityTons: 18, pricePerTon: 5200, image: images.palm, supplier: "Oasis Souf", available: "Now", status: "Available" },
  { id: "w6", title: "Olive pruning branches", category: "Olive waste", wilaya: "Béjaïa", quantityTons: 35, pricePerTon: 2600, image: images.olive, supplier: "Domaine Soummam", available: "In 2 weeks", status: "Available" },
];

export type Fertilizer = {
  id: string;
  name: string;
  type: string;
  composition: string;
  producer: string;
  wilaya: string;
  verified: boolean;
  price: number;
  unit: string;
  image: string;
  crops: string[];
  stock: number;
  description: string;
};

export const fertilizers: Fertilizer[] = [
  { id: "f1", name: "Ziban Palm Compost", type: "Organic compost", composition: "Lab-declared: N 1.8% · P 0.9% · K 1.6% · OM 42%", producer: "BioZiban SARL", wilaya: "Biskra", verified: true, price: 2400, unit: "50 kg bag", image: images.fert, crops: ["Date palm", "Vegetables", "Cereals"], stock: 840, description: "Composted date palm residues blended with animal manure, matured for 4 months." },
  { id: "f2", name: "Kabylie Olive Amendment", type: "Soil amendment", composition: "Lab-declared: OM 38% · K 2.1% · pH 7.4", producer: "Oléo-Valor", wilaya: "Tizi Ouzou", verified: true, price: 2100, unit: "50 kg bag", image: images.farmer, crops: ["Olive", "Fruit trees", "Vineyards"], stock: 520, description: "Stabilized olive pomace compost to improve soil structure and water retention." },
  { id: "f3", name: "Steppe Manure Pellets", type: "Organic fertilizer", composition: "Lab-declared: N 2.5% · P 1.4% · K 2.0%", producer: "Hauts-Plateaux Agro", wilaya: "Djelfa", verified: false, price: 2900, unit: "25 kg bag", image: images.manure, crops: ["Cereals", "Potato", "Vegetables"], stock: 310, description: "Pelletized composted manure, easy to spread mechanically. Quality report pending." },
  { id: "f4", name: "Mitidja Green Vermicompost", type: "Vermicompost", composition: "Lab-declared: N 1.5% · OM 35% · C/N 12", producer: "Mitidja Verte", wilaya: "Blida", verified: true, price: 3300, unit: "25 kg bag", image: images.veg, crops: ["Citrus", "Vegetables", "Greenhouse"], stock: 190, description: "Earthworm compost made from sorted fruit and vegetable residues." },
];

export const crops = ["Date palm", "Olive", "Cereals", "Potato", "Vegetables", "Citrus", "Fruit trees", "Vineyards", "Greenhouse"];

export const offers = [
  { id: "o1", company: "BioZiban SARL", listing: "Deglet Nour palm fronds", quantity: 20, price: 3400, wilaya: "Biskra", status: "Pending" as const },
  { id: "o2", company: "Oléo-Valor", listing: "Olive pruning branches", quantity: 35, price: 2500, wilaya: "Béjaïa", status: "Pending" as const },
  { id: "o3", company: "Hauts-Plateaux Agro", listing: "Sheep & cattle manure", quantity: 40, price: 2900, wilaya: "Djelfa", status: "Accepted" as const },
];

export const orders = [
  { id: "DZC-1042", product: "Ziban Palm Compost", qty: 20, total: 48000, date: "2026-12-02", status: "In transit", step: 2 },
  { id: "DZC-1031", product: "Kabylie Olive Amendment", qty: 10, total: 21000, date: "2026-11-18", status: "Delivered", step: 3 },
  { id: "DZC-1019", product: "Mitidja Green Vermicompost", qty: 6, total: 19800, date: "2026-10-27", status: "Delivered", step: 3 },
];

export const orderSteps = ["Confirmed", "Prepared", "In transit", "Delivered"];

export const batches = [
  { id: "B-221", product: "Ziban Palm Compost", input: "Palm residues + manure", tons: 60, stage: "Maturation", progress: 70, start: "2026-09-10" },
  { id: "B-222", product: "Kabylie Olive Amendment", input: "Olive pomace", tons: 40, stage: "Thermophilic phase", progress: 35, start: "2026-11-02" },
  { id: "B-223", product: "Steppe Manure Pellets", input: "Animal manure", tons: 25, stage: "Lab testing", progress: 90, start: "2026-08-15" },
];

export const inventory = [
  { material: "Date palm residues", tons: 84, capacity: 150 },
  { material: "Olive pomace", tons: 46, capacity: 100 },
  { material: "Animal manure", tons: 112, capacity: 160 },
  { material: "Fruit & veg residues", tons: 9, capacity: 40 },
];

export const monthlyStats = [
  { month: "Jul", collected: 120, produced: 70 },
  { month: "Aug", collected: 150, produced: 92 },
  { month: "Sep", collected: 135, produced: 101 },
  { month: "Oct", collected: 180, produced: 118 },
  { month: "Nov", collected: 210, produced: 140 },
  { month: "Dec", collected: 195, produced: 152 },
];

export const matches = [
  { id: "m1", supplier: "Ferme Ziban", waste: "Date palm residues", company: "BioZiban SARL", score: 94, distanceKm: 12, quantity: 42, capacity: 60, logistics: 18000, availability: "Now", reason: "Same wilaya, exact feedstock match and spare processing capacity this month." },
  { id: "m2", supplier: "Huilerie Djurdjura", waste: "Olive pomace", company: "Oléo-Valor", score: 88, distanceKm: 34, quantity: 28, capacity: 40, logistics: 26000, availability: "Now", reason: "Pomace is the company's main input; short route along RN12." },
  { id: "m3", supplier: "Élevage Ouled Naïl", waste: "Animal manure", company: "Hauts-Plateaux Agro", score: 81, distanceKm: 58, quantity: 65, capacity: 30, logistics: 41000, availability: "In 1 week", reason: "Good compatibility but quantity exceeds monthly capacity — split into two pickups." },
  { id: "m4", supplier: "Oasis Souf", waste: "Date waste", company: "BioZiban SARL", score: 72, distanceKm: 220, quantity: 18, capacity: 60, logistics: 64000, availability: "Now", reason: "Compatible feedstock, but longer distance raises logistics cost." },
];

export const notifications = [
  { id: "n1", title: "New offer received", body: "BioZiban SARL offered 3,400 DZD/t for your palm fronds.", time: "10 min ago", unread: true },
  { id: "n2", title: "Collection scheduled", body: "Pickup of 40 t manure confirmed for Dec 14 in Djelfa.", time: "2 h ago", unread: true },
  { id: "n3", title: "Order DZC-1042 shipped", body: "Your Ziban Palm Compost order is on its way.", time: "Yesterday", unread: false },
  { id: "n4", title: "Quality report available", body: "Lab report for batch B-223 has been uploaded.", time: "3 days ago", unread: false },
];

export const formatDZD = (n: number) => `${n.toLocaleString("fr-DZ")} DZD`;
