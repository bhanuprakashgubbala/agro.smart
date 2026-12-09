# AGROCONNECT – Smart Remote Agriculture Management System
> *"Your Land, Our Responsibility – Farming Without Distance."*

AGROCONNECT is a full-stack remote agriculture management platform built with **React + Tailwind CSS + Recharts + Leaflet** on the frontend and **Python FastAPI + SQLite + Pillow CV** on the backend. It enables nonresident landowners (e.g., NRI landowners with farms in Bhimavaram, Andhra Pradesh) to register land, monitor IoT sensors & 360° CCTV, automate smart irrigation, inspect satellite NDVI health, run AI crop disease screening with Agricultural Expert verification, book DGCA-compliant drone operators & farm workers, manage machinery, track expenses/harvest ROI, and trade produce.

---

## 1. Quick Start (Extract & Run Immediately)

The React production bundle is pre-built in `frontend/dist/`, so you can launch the complete application using Python alone:

### Windows
```bat
cd AGROCONNECT
python -m venv .venv
.venv\Scripts\activate
pip install -r backend\requirements.txt
run.bat
```

### Linux / macOS
```bash
cd AGROCONNECT
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
chmod +x run.sh && ./run.sh
```

Then open:
- **Web Application:** http://localhost:8000
- **Interactive API Docs (Swagger UI):** http://localhost:8000/docs

The SQLite database (`backend/agroconnect.db`) is automatically created from `backend/schema.sql` and seeded by `backend/seed.py` on first startup. Delete `backend/agroconnect.db` to reset demo data.

### Optional: Run Frontend in Development Mode
```bash
cd frontend
npm install
npm run dev      # Starts Vite dev server at http://localhost:5173 (proxies /api -> :8000)
npm run build    # Rebuilds production bundle into frontend/dist/
```

---

## 2. Demo Login Credentials (All 6 Roles)

| Role | User ID | Password | Dashboard & Capabilities |
|---|---|---|---|
| **Farmer / Landowner** | `FARM001` | `Farm@123` | Remote Command Center, Land & Plots GIS, IoT, Irrigation, CCTV, Satellite NDVI, AI Advisory, Drone & Worker Booking, Expenses/Harvest, Marketplace, Subscriptions |
| **Agricultural Worker** | `WORK001` | `Work@123` | Worker Hub, availability & wage rate settings, accept/reject shifts, completion notes |
| **Agricultural Expert** | `EXP001` | `Expert@123` | Expert Verification Desk, review uploaded leaf photos & AI pre-screens, approve safe pesticide prescriptions |
| **Drone Operator** | `DRONE001` | `Drone@123` | Drone Operations Console, DGCA compliance status, accept/reject flights, submit flight completion reports |
| **Equipment Manager** | `EQ001` | `Equip@123` | Equipment Fleet Management, add machinery, update `available`/`in-use`/`maintenance` status & farm assignment |
| **Super Administrator** | `ADMIN001` | `Admin@123` | Platform Analytics, User & Verification Management, Land Deed Approval, Subscription Pricing, Complaints, Broadcasts |

*(Additional seeded providers: `WORK002`, `WORK003`, `DRONE002`)*

---

## 3. Project Structure

```
AGROCONNECT/
├── .env.example                 # Environment variable template
├── README.md                    # Documentation & setup guide
├── run.bat / run.sh             # One-command backend + SPA launchers
├── backend/
│   ├── main.py                  # FastAPI application & all REST endpoints
│   ├── auth.py                  # PBKDF2 password hashing, expiring bearer sessions, RBAC
│   ├── db.py                    # SQLite connection & query helpers
│   ├── ai_engine.py             # Crop knowledge base, Pillow CV leaf analyzer, EN/TE AgroBot
│   ├── schema.sql               # Normalized SQLite relational schema (19 tables)
│   ├── seed.py                  # Idempotent demo seed data (Bhimavaram & Undi farms)
│   ├── requirements.txt         # Python dependencies
│   └── uploads/                 # Stored land ownership documents & crop leaf images
├── frontend/
│   ├── package.json
│   ├── build.mjs                # Production esbuild + Tailwind CSS bundler
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx              # Role-based shell, EN/TE i18n switcher, routing
│       ├── api.js               # HTTP & multipart FormData client
│       ├── i18n.js              # English & Telugu translations
│       ├── components/          # UI primitives, Leaflet FarmMap (polygon boundaries), AgroBot
│       └── pages/               # 15+ full modules & 6 role dashboards
├── iot/
│   ├── esp32_agroconnect.ino    # Arduino/ESP32 firmware sketch for sensors & relay pump
│   └── mqtt_http_bridge.py      # MQTT-to-HTTP bridge forwarding telemetry to /api/ingest
└── tests/
    └── test_api.py              # Automated end-to-end API & workflow test suite
```

---

## 4. What Is Real vs. Simulated

- **Real & Persisted in SQLite:**
  - PBKDF2-HMAC-SHA256 password hashing, expiring bearer token sessions, 6-role RBAC, user registration.
  - Land registration, GeoJSON boundary polygons, real multipart ownership document uploads (`/api/farms/{id}/document`), plot subdivision & acreage validation.
  - Real `POST /api/ingest` IoT telemetry endpoint (`X-Device-Key` authenticated) that switches the dashboard from `SIMULATED DEMO` to `LIVE DEVICE DATA`.
  - Irrigation state, manual/auto threshold rules, daily schedules, emergency stop, water usage logs.
  - Crop photo upload & Pillow RGB color/lesion CV heuristic pre-screening + Agricultural Expert verification workflow.
  - Drone & Worker marketplaces with filtering, slot availability checks, DGCA drone compliance checklist gate, booking workflow, completion reports, and automatic expense logging.
  - Equipment fleet management, expenses CRUD, crop calendar, crop marketplace with buyer offers, complaints & admin resolution, CSV & JSON report downloads, English/Telugu UI.
- **Simulated (Clearly Labeled in UI):**
  - Default IoT sensor readings until an ESP32/MQTT device posts data to `/api/ingest`.
  - 360° CCTV camera console & intrusion event feed (RTSP/HLS placeholder URLs ready for real NVR streams).
  - Satellite NDVI vegetation curve & weather forecast (ready for Sentinel Hub & OpenWeatherMap API keys).
  - Subscription payment checkout & booking escrow records (`completed_demo` / `escrow_demo`).

---

## 5. Connecting Real IoT Hardware (ESP32 / MQTT)

1. Flash `iot/esp32_agroconnect.ino` onto your ESP32 with your Wi-Fi credentials and server IP, **or** run the MQTT bridge:
   ```bash
   pip install paho-mqtt requests
   python iot/mqtt_http_bridge.py
   ```
2. Test ingestion manually:
   ```bash
   curl -X POST http://localhost:8000/api/ingest \
     -H "Content-Type: application/json" \
     -H "X-Device-Key: dev-device-key" \
     -d '{"farm_id":1,"moisture":42.5,"soil_temp":25.8,"air_temp":30.4,"humidity":65,"water_level":74,"rain":0,"ph":6.7}'
   ```

---

## 6. API Summary (Full Interactive Docs at `/docs`)

- **Auth:** `POST /api/login` · `POST /api/register` · `GET /api/me` · `PATCH /api/me/availability` · `POST /api/logout`
- **Land & Plots:** `GET|POST /api/farms` · `PUT /api/farms/{id}` · `POST /api/farms/{id}/document` · `POST /api/farms/{id}/plots` · `PATCH /api/plots/{id}`
- **IoT & Irrigation:** `GET /api/sensors/{farm}` · `POST /api/ingest` · `GET|POST /api/irrigation/{farm}` · `POST /api/irrigation/{farm}/auto-check`
- **Monitoring & Forecasts:** `GET /api/monitor/{farm}` · `GET /api/weather/{farm}` · `GET /api/harvest/{farm}`
- **AI & Calendar:** `POST /api/advisory` · `GET /api/advisories` · `PATCH /api/advisories/{id}/verify` · `POST /api/chat` · `GET|POST /api/calendar` · `PATCH /api/calendar/{id}`
- **Bookings & Equipment:** `GET /api/providers/{worker|drone}` · `GET|POST /api/bookings` · `PATCH /api/bookings/{id}` · `GET|POST /api/equipment` · `PATCH /api/equipment/{id}`
- **Finance & Market:** `GET|POST /api/expenses` · `DELETE /api/expenses/{id}` · `GET /api/report.csv` · `GET /api/summary-report` · `GET|POST /api/market` · `GET|POST /api/market/{id}/inquiries` · `PATCH /api/market/inquiries/{id}`
- **Subscriptions, Complaints & Admin:** `GET /api/plans` · `POST /api/subscribe/{plan}` · `PUT /api/plans/{plan}` · `GET /api/payments` · `GET|POST /api/complaints` · `PATCH /api/complaints/{id}` · `GET /api/notifications` · `POST /api/notifications/emergency` · `GET /api/admin/stats|users` · `PATCH /api/admin/users/{id}` · `PATCH /api/admin/farms/{id}/verify` · `POST /api/admin/broadcast`

---

## 7. Running Tests

```bash
python -m unittest tests/test_api.py
```
Covers all 6 demo logins, RBAC permissions, land registration + document upload + plot validation, IoT simulated vs live device ingest, irrigation emergency override, Pillow crop photo CV analysis + expert verification, EN/TE AgroBot, drone compliance gate & completion report, equipment CRUD, marketplace offers, and built SPA serving.
