"""Seed demo data for AgroConnect. Idempotent and runs automatically on first startup."""
import json
import secrets
from auth import hash_password

USERS = [
    # uid, name, role, password, email, phone, location, exp_years, rate, skills, rating, verified, available, plan
    ("FARM001", "Ravi Kumar (NRI Landowner)", "farmer", "Farm@123", "ravi.kumar@agroconnect.demo", "+1-408-555-0192", "San Jose, USA (Land: Bhimavaram, AP)", 8, 0, "", 0, 1, 1, "PRO"),
    ("WORK001", "Lakshmi Devi", "worker", "Work@123", "lakshmi.worker@agroconnect.demo", "+91-98480-11223", "Bhimavaram, AP", 12, 600, "planting,harvesting,general labour", 4.8, 1, 1, "BASIC"),
    ("WORK002", "Srinu Babu", "worker", "Work@123", "srinu.worker@agroconnect.demo", "+91-98480-22334", "Undi, West Godavari", 9, 550, "irrigation,fertilizer application,field maintenance", 4.5, 1, 1, "BASIC"),
    ("WORK003", "Venkat Rao", "worker", "Work@123", "venkat.worker@agroconnect.demo", "+91-98480-33445", "Palakollu, AP", 5, 500, "field maintenance,general labour,harvesting", 4.2, 0, 1, "BASIC"),
    ("EXP001", "Dr. Anitha Reddy (Agronomist)", "expert", "Expert@123", "anitha.expert@agroconnect.demo", "+91-94401-55667", "ANGRAU Research Station, AP", 15, 0, "paddy,maize,pest management,soil science", 4.9, 1, 1, "BASIC"),
    ("DRONE001", "SkyAgri Drone Services", "drone", "Drone@123", "skyagri@agroconnect.demo", "+91-99890-77889", "Bhimavaram Hub, AP", 6, 450, "spraying,mapping,crop health survey", 4.8, 1, 1, "BASIC"),
    ("DRONE002", "Godavari AeroTech", "drone", "Drone@123", "godavari.drone@agroconnect.demo", "+91-99890-88990", "Tadepalligudem, AP", 4, 520, "spraying,seeding", 4.5, 1, 1, "BASIC"),
    ("EQ001", "Mahesh Equipment Hub", "equipment", "Equip@123", "mahesh.eq@agroconnect.demo", "+91-97012-44556", "Bhimavaram Depot, AP", 10, 0, "tractors,pumps,harvesters,sprayers", 4.7, 1, 1, "BASIC"),
    ("ADMIN001", "Super Administrator", "admin", "Admin@123", "admin@agroconnect.demo", "+91-40-4000-9000", "Hyderabad HQ, India", 10, 0, "platform governance", 5.0, 1, 1, "ENTERPRISE"),
]


def seed(c):
    if c.execute("SELECT COUNT(*) FROM users").fetchone()[0] > 0:
        return

    for uid, name, role, pw, email, phone, loc, exp, rate, sk, rt, vf, avail, plan in USERS:
        salt = secrets.token_hex(8)
        c.execute(
            """INSERT INTO users(uid,name,role,email,phone,location,experience_years,salt,pwd,rate,skills,rating,verified,available,plan)
               VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (uid, name, role, email, phone, loc, exp, salt, hash_password(pw, salt), rate, sk, rt, vf, avail, plan),
        )

    # Farm 1: 10-acre Bhimavaram Paddy Farm with GeoJSON boundary polygon
    boundary_1 = json.dumps([
        [16.5468, 81.5188],
        [16.5468, 81.5236],
        [16.5430, 81.5236],
        [16.5430, 81.5188],
    ])
    c.execute(
        """INSERT INTO farms(owner_id,name,survey_no,acres,location,lat,lng,crop,soil_type,boundary_json,doc_verified)
           VALUES(1,'Bhimavaram Paddy Estate','SY-214/3A',10.0,'Bhimavaram, West Godavari, AP',16.5449,81.5212,'Paddy','Alluvial Clay',?,1)""",
        (boundary_1,),
    )
    # Farm 2: 4.5-acre Undi Horticulture & Maize Farm
    boundary_2 = json.dumps([
        [16.5825, 81.4620],
        [16.5825, 81.4660],
        [16.5792, 81.4660],
        [16.5792, 81.4620],
    ])
    c.execute(
        """INSERT INTO farms(owner_id,name,survey_no,acres,location,lat,lng,crop,soil_type,boundary_json,doc_verified)
           VALUES(1,'Undi Canal Greenlands','SY-108/1B',4.5,'Undi, Andhra Pradesh',16.5808,81.4640,'Maize','Fertile Loam',?,1)""",
        (boundary_2,),
    )

    # Plots
    c.executemany(
        "INSERT INTO plots(farm_id,name,acres,crop,stage,sowing_date,health_score) VALUES(?,?,?,?,?,?,?)",
        [
            (1, "Plot A - North Canal", 6.0, "Paddy", "Panicle Initiation", "2026-10-15", 91),
            (1, "Plot B - South Bund", 4.0, "Paddy", "Active Tillering", "2026-10-22", 84),
            (2, "Plot C - East Block", 4.5, "Maize", "Knee-High Vegetative", "2026-11-05", 89),
        ],
    )

    # Irrigation states & logs
    c.executemany(
        "INSERT INTO irrigation(farm_id,pump,threshold,auto,schedule_time,schedule_enabled,water_used_liters) VALUES(?,?,?,?,?,?,?)",
        [
            (1, 0, 34, 1, "06:00", 1, 18500),
            (2, 0, 30, 0, "05:30", 0, 7400),
        ],
    )
    c.executemany(
        "INSERT INTO irrigation_log(farm_id,action,liters) VALUES(?,?,?)",
        [
            (1, "Scheduled morning drip/canal cycle completed (06:00)", 4200),
            (1, "Auto-rule verified: soil moisture 38% > 34% threshold", 0),
            (2, "Manual irrigation run (2 hrs)", 3100),
        ],
    )

    # Subscription plans
    c.executemany(
        "INSERT INTO plans(id,price,max_farms,features,service_fee_pct) VALUES(?,?,?,?,?)",
        [
            ("BASIC", 499, 1, "1 Registered Farm, Weather Alerts, Simulated/Basic IoT Sensors, Standard Support", 6.0),
            ("PRO", 1499, 5, "Up to 5 Farms, 360° CCTV Console, Live IoT + ESP32/MQTT, AI Crop Disease Detection & Expert Review, Satellite NDVI", 3.5),
            ("ENTERPRISE", 3999, 999, "Unlimited Farms, Priority Drone & Worker Dispatch, Dedicated Agronomist, Full Financial & Harvest Analytics", 1.5),
        ],
    )

    # Equipment inventory
    c.executemany(
        "INSERT INTO equipment(name,type,status,location,hourly_rate,last_service_date,next_service_date,assigned_farm_id,notes) VALUES(?,?,?,?,?,?,?,?,?)",
        [
            ("Mahindra Yuvo 575 Tractor", "Tractor", "available", "Bhimavaram Depot", 650, "2026-11-10", "2027-02-10", None, "45HP 4WD ready for rotavator/ploughing"),
            ("Submersible Bore Pump 5HP", "Pump", "in-use", "Bhimavaram Paddy Estate", 120, "2026-10-01", "2027-01-01", 1, "Connected to Plot A intake"),
            ("DJI Agras T40 Battery Pack", "Drone Gear", "available", "Bhimavaram Depot", 250, "2026-11-28", "2027-01-28", None, "Field charging unit included"),
            ("Combine Harvester Kubota", "Harvester", "maintenance", "Tadepalligudem Workshop", 1400, "2026-09-15", "2026-12-15", None, "Blade sharpening in progress"),
            ("Knapsack Power Sprayer", "Sprayer", "available", "Undi Sub-Depot", 180, "2026-11-20", "2027-02-20", None, "20L tank calibrated"),
        ],
    )
    c.execute("INSERT INTO equipment_logs(equipment_id,action,performed_by) VALUES(1,'Routine oil & filter check passed','Mahesh Equipment Hub')")
    c.execute("INSERT INTO equipment_logs(equipment_id,action,performed_by) VALUES(4,'Scheduled blade alignment & belt check','Mahesh Equipment Hub')")

    # Bookings (drone & worker)
    c.executemany(
        "INSERT INTO bookings(kind,farmer_id,provider_id,farm_id,plot_id,service,date,time_slot,qty,price,status,compliance,report) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
        [
            ("drone", 1, 6, 1, 1, "crop health survey", "2026-12-01", "07:00 AM", 6.0, 2700, "completed", 1, "Multispectral NDVI flight completed across 6 acres. Minor chlorosis noted near northeast bund."),
            ("drone", 1, 6, 1, 2, "spraying", "2026-12-15", "07:30 AM", 4.0, 1800, "accepted", 1, ""),
            ("worker", 1, 2, 1, 1, "field maintenance", "2026-12-14", "06:30 AM", 2, 1200, "accepted", 0, ""),
            ("worker", 1, 3, 2, 3, "fertilizer application", "2026-12-18", "08:00 AM", 1, 550, "pending", 0, ""),
        ],
    )

    # Expenses
    c.executemany(
        "INSERT INTO expenses(farmer_id,farm_id,category,description,amount,date) VALUES(?,?,?,?,?,?)",
        [
            (1, 1, "Seeds", "Certified MTU-1010 Paddy Seeds (250 kg)", 9500, "2026-10-12"),
            (1, 1, "Labor", "Transplanting crew (6 workers x 2 days)", 7200, "2026-10-16"),
            (1, 1, "Fertilizer", "Basal NPK + Zinc Sulphate", 6400, "2026-10-20"),
            (1, 1, "Drone", "Multispectral Crop Health Survey (Plot A)", 2700, "2026-12-01"),
            (1, 2, "Seeds", "Pioneer Maize Hybrid Seed (36 kg)", 4800, "2026-11-04"),
            (1, 2, "Irrigation", "Drip lateral maintenance & pump electricity", 2100, "2026-11-22"),
        ],
    )

    # Crop Calendar
    c.executemany(
        "INSERT INTO crop_calendar(farm_id,crop,stage,start_date,end_date,task,status) VALUES(?,?,?,?,?,?,?)",
        [
            (1, "Paddy", "Land Prep & Transplanting", "2026-10-10", "2026-10-22", "Puddling, basal dose & seedling transplant", "completed"),
            (1, "Paddy", "Active Tillering", "2026-11-01", "2026-11-25", "First top-dress Urea & weed management", "completed"),
            (1, "Paddy", "Panicle Initiation", "2026-12-05", "2026-12-20", "Monitor BPH/Blast & drone foliar micro-nutrient spray", "in_progress"),
            (1, "Paddy", "Grain Filling & Harvest", "2027-01-10", "2027-02-05", "Drain water 10 days prior; schedule Combine Harvester", "scheduled"),
            (2, "Maize", "Knee-High Stage", "2026-11-25", "2026-12-15", "Check whorl for Fall Armyworm & side-dress nitrogen", "in_progress"),
        ],
    )

    # AI Advisories (including one pending expert verification)
    c.executemany(
        "INSERT INTO advisories(farmer_id,farm_id,crop,soil,season,question,ai_diagnosis,ai_confidence,recommended_action,status,expert_id,expert_notes,verified_prescription) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
        [
            (1, 1, "Paddy", "Alluvial Clay", "Rabi", "Seeing slight yellowing on lower leaves in Plot B",
             "Suspected Chlorosis / Nitrogen-Zinc Deficiency or Sap-Sucking Pest Stress", 0.81,
             "Check soil pH and leaf undersides; submit to Agricultural Expert for nutrient confirmation.",
             "pending_expert", None, "", ""),
            (1, 1, "Paddy", "Alluvial Clay", "Rabi", "Preventive check for brown plant hopper during panicle stage",
             "Preventive IPM Advisory — Panicle Initiation Stage", 0.90,
             "Maintain alleyways in paddy and monitor water level.",
             "verified", 5, "Verified for coastal AP Rabi paddy.", "Use neem oil 1500 ppm @ 3 ml/L as preventive; avoid synthetic pyrethroids unless >10 hoppers/hill."),
        ],
    )

    # Crop Marketplace + Buyer Inquiries
    c.executemany(
        "INSERT INTO market(seller_id,crop,variety,qty_kg,price_per_kg,location,quality_grade,contact) VALUES(?,?,?,?,?,?,?,?)",
        [
            (1, "Paddy", "MTU-1010 (Raw)", 12000, 23.5, "Bhimavaram, AP", "Grade A", "Platform Escrow / +1-408-555-0192"),
            (1, "Maize", "Yellow Dent Hybrid", 6500, 21.0, "Undi, AP", "Grade A", "Platform Escrow / +1-408-555-0192"),
        ],
    )
    c.execute(
        "INSERT INTO market_inquiries(listing_id,buyer_name,buyer_contact,offer_price_per_kg,qty_kg,message,status) VALUES(?,?,?,?,?,?,?)",
        (1, "Sri Sai Rice Millers, Tadepalligudem", "+91-98660-12345", 23.0, 10000, "Ready for immediate farm-gate pickup with moisture check.", "pending"),
    )

    # Payments & Complaints
    c.execute(
        "INSERT INTO payments(user_id,kind,reference_id,amount,plan_id,status,mode) VALUES(?,?,?,?,?,?,?)",
        (1, "subscription", "SUB-PRO-2026", 1499, "PRO", "completed_demo", "SIMULATED_CARD"),
    )
    c.execute(
        "INSERT INTO complaints(user_id,subject,category,description,status,admin_reply) VALUES(?,?,?,?,?,?)",
        (1, "Request boundary verification for Undi farm", "Land Verification", "Uploaded survey extract for SY-108/1B, requesting admin badge confirmation.", "resolved", "Verified against AP Meebhoomi survey coordinates."),
    )

    # Notifications
    c.executemany(
        "INSERT INTO notifications(user_id,kind,msg) VALUES(?,?,?)",
        [
            (1, "alert", "AI Advisory #1 (Plot B yellowing) queued for Dr. Anitha Reddy's verification."),
            (1, "info", "SkyAgri Drone Services accepted spraying booking #2 for 2026-12-15."),
            (1, "weather", "Weather Alert (Demo): Light evening showers possible in Bhimavaram in 48h."),
            (5, "alert", "New farmer query #1 awaiting expert verification."),
            (6, "info", "New drone spraying assignment #2 confirmed for Bhimavaram Paddy Estate."),
        ],
    )

    c.commit()
