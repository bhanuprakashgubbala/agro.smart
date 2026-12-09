CREATE TABLE IF NOT EXISTS users(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uid TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    email TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    location TEXT DEFAULT '',
    experience_years INT DEFAULT 0,
    salt TEXT NOT NULL,
    pwd TEXT NOT NULL,
    active INT DEFAULT 1,
    rate REAL DEFAULT 0,
    skills TEXT DEFAULT '',
    rating REAL DEFAULT 0,
    verified INT DEFAULT 0,
    available INT DEFAULT 1,
    plan TEXT DEFAULT 'BASIC',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sessions(
    token TEXT PRIMARY KEY,
    user_id INT NOT NULL,
    expires_at REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS farms(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id INT NOT NULL,
    name TEXT NOT NULL,
    survey_no TEXT NOT NULL,
    acres REAL NOT NULL,
    location TEXT NOT NULL,
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    crop TEXT DEFAULT '',
    soil_type TEXT DEFAULT 'Alluvial Clay',
    boundary_json TEXT DEFAULT '',
    doc_filename TEXT DEFAULT '',
    doc_verified INT DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS plots(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    farm_id INT NOT NULL,
    name TEXT NOT NULL,
    acres REAL NOT NULL,
    crop TEXT DEFAULT '',
    stage TEXT DEFAULT 'Vegetative',
    sowing_date TEXT DEFAULT '',
    health_score INT DEFAULT 88
);

CREATE TABLE IF NOT EXISTS readings(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    farm_id INT NOT NULL,
    ts TEXT DEFAULT CURRENT_TIMESTAMP,
    moisture REAL NOT NULL,
    soil_temp REAL NOT NULL,
    air_temp REAL NOT NULL,
    humidity REAL NOT NULL,
    water_level REAL NOT NULL,
    rain REAL DEFAULT 0,
    ph REAL DEFAULT 6.8,
    source TEXT DEFAULT 'device'
);

CREATE TABLE IF NOT EXISTS irrigation(
    farm_id INTEGER PRIMARY KEY,
    pump INT DEFAULT 0,
    threshold REAL DEFAULT 32,
    auto INT DEFAULT 0,
    schedule_time TEXT DEFAULT '06:00',
    schedule_enabled INT DEFAULT 0,
    water_used_liters REAL DEFAULT 12400,
    last_updated TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS irrigation_log(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    farm_id INT NOT NULL,
    ts TEXT DEFAULT CURRENT_TIMESTAMP,
    action TEXT NOT NULL,
    liters REAL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS bookings(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL,
    farmer_id INT NOT NULL,
    provider_id INT NOT NULL,
    farm_id INT NOT NULL,
    plot_id INT DEFAULT NULL,
    service TEXT NOT NULL,
    date TEXT NOT NULL,
    time_slot TEXT DEFAULT '08:00 AM',
    qty REAL NOT NULL,
    price REAL NOT NULL,
    status TEXT DEFAULT 'pending',
    compliance INT DEFAULT 0,
    report TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS equipment(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    status TEXT DEFAULT 'available',
    location TEXT NOT NULL,
    hourly_rate REAL DEFAULT 350,
    last_service_date TEXT DEFAULT '',
    next_service_date TEXT DEFAULT '',
    assigned_farm_id INT DEFAULT NULL,
    notes TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS equipment_logs(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    equipment_id INT NOT NULL,
    ts TEXT DEFAULT CURRENT_TIMESTAMP,
    action TEXT NOT NULL,
    performed_by TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS advisories(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    farmer_id INT NOT NULL,
    farm_id INT DEFAULT NULL,
    crop TEXT DEFAULT '',
    soil TEXT DEFAULT '',
    season TEXT DEFAULT '',
    question TEXT DEFAULT '',
    photo_filename TEXT DEFAULT '',
    ai_diagnosis TEXT DEFAULT '',
    ai_confidence REAL DEFAULT 0,
    recommended_action TEXT DEFAULT '',
    status TEXT DEFAULT 'ai_generated',
    expert_id INT DEFAULT NULL,
    expert_notes TEXT DEFAULT '',
    verified_prescription TEXT DEFAULT '',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS expenses(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    farmer_id INT NOT NULL,
    farm_id INT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    amount REAL NOT NULL,
    date TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS crop_calendar(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    farm_id INT NOT NULL,
    crop TEXT NOT NULL,
    stage TEXT NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    task TEXT NOT NULL,
    status TEXT DEFAULT 'scheduled'
);

CREATE TABLE IF NOT EXISTS market(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    seller_id INT NOT NULL,
    crop TEXT NOT NULL,
    variety TEXT DEFAULT '',
    qty_kg REAL NOT NULL,
    price_per_kg REAL NOT NULL,
    location TEXT NOT NULL,
    quality_grade TEXT DEFAULT 'Grade A',
    contact TEXT DEFAULT 'via platform message',
    status TEXT DEFAULT 'active',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS market_inquiries(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    listing_id INT NOT NULL,
    buyer_name TEXT NOT NULL,
    buyer_contact TEXT NOT NULL,
    offer_price_per_kg REAL NOT NULL,
    qty_kg REAL NOT NULL,
    message TEXT DEFAULT '',
    status TEXT DEFAULT 'pending',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS plans(
    id TEXT PRIMARY KEY,
    price REAL NOT NULL,
    max_farms INT NOT NULL,
    features TEXT NOT NULL,
    service_fee_pct REAL DEFAULT 5.0
);

CREATE TABLE IF NOT EXISTS payments(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INT NOT NULL,
    kind TEXT NOT NULL,
    reference_id TEXT DEFAULT '',
    amount REAL NOT NULL,
    plan_id TEXT DEFAULT '',
    status TEXT DEFAULT 'completed_demo',
    mode TEXT DEFAULT 'SIMULATED_UPI_CARD',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS complaints(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INT NOT NULL,
    subject TEXT NOT NULL,
    category TEXT DEFAULT 'Service',
    description TEXT NOT NULL,
    status TEXT DEFAULT 'open',
    admin_reply TEXT DEFAULT '',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notifications(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INT NOT NULL,
    kind TEXT DEFAULT 'info',
    msg TEXT NOT NULL,
    is_read INT DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
