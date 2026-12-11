"""Creates ghalla.db with DEMO data (listings, company, offers, recipes)."""
import os, sqlite3
from engines import DB_PATH

if os.path.exists(DB_PATH):
    os.remove(DB_PATH)
c = sqlite3.connect(DB_PATH)
c.executescript("""
CREATE TABLE listings(id INTEGER PRIMARY KEY, category TEXT, quantity_kg REAL, price_per_kg REAL, wilaya TEXT,
  lat REAL, lng REAL, status TEXT, disposal_method TEXT, available_from TEXT, is_demo INTEGER DEFAULT 1);
CREATE TABLE companies(id INTEGER PRIMARY KEY, name TEXT, accepted_categories TEXT, min_qty_kg REAL,
  max_distance_km REAL, lat REAL, lng REAL);
CREATE TABLE recipes(product_type TEXT, description TEXT, category TEXT, share_pct REAL, source TEXT, verified INT);
CREATE TABLE offers(id INTEGER PRIMARY KEY, listing_id INT, company_id INT, price_per_kg REAL, total_dzd REAL, status TEXT);
""")
c.executemany("INSERT INTO listings VALUES (?,?,?,?,?,?,?,?,?,?,1)", [
 (1,"date_palm_residue",4000,5,"Biskra",34.85,5.73,"open","burned","2026-01-01"),
 (2,"date_palm_residue",1500,6,"Biskra",34.80,5.90,"open","dumped","2026-01-01"),
 (3,"manure",2500,3,"Biskra",34.70,5.60,"open","spread","2026-01-01"),
 (4,"olive_pomace",3000,4,"Tizi Ouzou",36.71,4.05,"open","dumped","2026-01-01"),
 (5,"manure",800,3,"Batna",35.55,6.17,"open","unknown","2026-01-01"),
])
c.execute("INSERT INTO companies VALUES (1,'Demo Compost Biskra','date_palm_residue,manure',1000,150,34.85,5.73)")
# PLACEHOLDER recipe shares (verified=0): replace with sourced values before presenting
c.executemany("INSERT INTO recipes VALUES (?,?,?,?,?,0)", [
 ("palm_manure_compost","Compost from date palm residues and manure","date_palm_residue",65,"TO FILL (placeholder)"),
 ("palm_manure_compost","Compost from date palm residues and manure","manure",35,"TO FILL (placeholder)"),
 ("olive_manure_compost","Compost from olive pomace and manure","olive_pomace",70,"TO FILL (placeholder)"),
 ("olive_manure_compost","Compost from olive pomace and manure","manure",30,"TO FILL (placeholder)"),
])
c.commit(); c.close()
print("ghalla.db created (demo data).")
