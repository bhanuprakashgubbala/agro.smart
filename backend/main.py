"""AgroConnect FastAPI Backend – Smart Remote Agriculture Management System."""
import csv
import io
import json
import os
import random
import secrets
import time
from typing import Optional

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from ai_engine import agrobot_reply, generate_advisory
from vision_yolo import detect_frame
from auth import (
    create_session,
    current_user,
    farm_for_user,
    hash_password,
    pub_user,
    require_roles,
)
from db import UPLOADS_DIR, ex, init_db, notify, q

HERE = os.path.dirname(os.path.abspath(__file__))
DEVICE_KEY = os.getenv("DEVICE_KEY", "dev-device-key")
FRONTEND_DIR = os.path.abspath(os.path.join(HERE, "..", "frontend"))
DIST_DIR = os.path.join(FRONTEND_DIR, "dist")

app = FastAPI(
    title="AgroConnect API",
    description="Smart Remote Agriculture Management System — Your Land, Our Responsibility.",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    init_db()


# Ensure DB is initialized even in environments where startup event hasn't fired yet
init_db()


# ---------------------------------------------------------------------------
# Auth & Account Management
# ---------------------------------------------------------------------------
class LoginIn(BaseModel):
    user_id: str
    password: str


class RegisterIn(BaseModel):
    uid: str = Field(min_length=3, max_length=24)
    name: str = Field(min_length=2, max_length=80)
    role: str = Field(pattern="^(farmer|worker|expert|drone|equipment)$")
    password: str = Field(min_length=6)
    email: str = ""
    phone: str = ""
    location: str = ""
    skills: str = ""
    rate: float = Field(default=0, ge=0)
    experience_years: int = Field(default=0, ge=0)


@app.post("/api/login")
def login(b: LoginIn):
    u = q("SELECT * FROM users WHERE uid = ?", (b.user_id.strip().upper(),), one=True)
    if not u or hash_password(b.password, u["salt"]) != u["pwd"]:
        raise HTTPException(401, "Invalid User ID or Password")
    if not u["active"]:
        raise HTTPException(403, "Account disabled by administrator")
    token = create_session(u["id"])
    return {"token": token, "user": pub_user(u)}


@app.post("/api/register")
def register(b: RegisterIn):
    uid = b.uid.strip().upper()
    if q("SELECT id FROM users WHERE uid = ?", (uid,), one=True):
        raise HTTPException(409, "User ID already exists")
    salt = secrets.token_hex(8)
    user_id = ex(
        """INSERT INTO users(uid,name,role,email,phone,location,experience_years,salt,pwd,rate,skills,rating,verified,available,plan)
           VALUES(?,?,?,?,?,?,?,?,?,?,?,4.5,0,1,'BASIC')""",
        (uid, b.name, b.role, b.email, b.phone, b.location, b.experience_years, salt, hash_password(b.password, salt), b.rate, b.skills),
    )
    u = q("SELECT * FROM users WHERE id = ?", (user_id,), one=True)
    token = create_session(user_id)
    return {"token": token, "user": pub_user(u)}


@app.get("/api/me")
def get_me(u=Depends(current_user)):
    return pub_user(u)


class AvailabilityIn(BaseModel):
    available: bool
    rate: Optional[float] = Field(default=None, ge=0)
    skills: Optional[str] = None


@app.patch("/api/me/availability")
def update_availability(b: AvailabilityIn, u=Depends(require_roles("worker", "drone", "expert"))):
    ex("UPDATE users SET available = ? WHERE id = ?", (int(b.available), u["id"]))
    if b.rate is not None:
        ex("UPDATE users SET rate = ? WHERE id = ?", (b.rate, u["id"]))
    if b.skills is not None:
        ex("UPDATE users SET skills = ? WHERE id = ?", (b.skills, u["id"]))
    return pub_user(q("SELECT * FROM users WHERE id = ?", (u["id"],), one=True))


@app.post("/api/logout")
def logout(authorization: Optional[str] = Header(None), u=Depends(current_user)):
    tok = (authorization or "").replace("Bearer ", "").strip()
    ex("DELETE FROM sessions WHERE token = ?", (tok,))
    return {"ok": True}


# ---------------------------------------------------------------------------
# Farms, Land Registration, Boundaries, Ownership Docs & Plots
# ---------------------------------------------------------------------------
class FarmIn(BaseModel):
    name: str = Field(min_length=2)
    survey_no: str = Field(min_length=1)
    acres: float = Field(gt=0, le=100000)
    location: str = Field(min_length=2)
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    crop: str = ""
    soil_type: str = "Alluvial Clay"
    boundary_json: str = ""


@app.get("/api/farms")
def list_farms(u=Depends(require_roles("farmer", "admin", "expert"))):
    if u["role"] in ("admin", "expert"):
        rows = q("SELECT f.*, u.name as owner_name FROM farms f JOIN users u ON u.id = f.owner_id ORDER BY f.id")
    else:
        rows = q("SELECT * FROM farms WHERE owner_id = ? ORDER BY id", (u["id"],))
    for f in rows:
        f["plots"] = q("SELECT * FROM plots WHERE farm_id = ? ORDER BY id", (f["id"],))
    return rows


@app.post("/api/farms")
def create_farm(b: FarmIn, u=Depends(require_roles("farmer"))):
    plan_row = q("SELECT max_farms FROM plans WHERE id = ?", (u["plan"],), one=True)
    plan_limit = plan_row["max_farms"] if plan_row else {"BASIC": 1, "PRO": 5, "ENTERPRISE": 999}.get(u["plan"], 1)
    count = q("SELECT COUNT(*) n FROM farms WHERE owner_id = ?", (u["id"],), one=True)["n"]
    if count >= plan_limit:
        raise HTTPException(402, f"{u['plan']} plan allows up to {plan_limit} farm(s). Upgrade subscription to add more.")

    boundary = b.boundary_json
    if not boundary:
        d = 0.002
        boundary = json.dumps([
            [b.lat + d, b.lng - d],
            [b.lat + d, b.lng + d],
            [b.lat - d, b.lng + d],
            [b.lat - d, b.lng - d],
        ])

    fid = ex(
        """INSERT INTO farms(owner_id,name,survey_no,acres,location,lat,lng,crop,soil_type,boundary_json)
           VALUES(?,?,?,?,?,?,?,?,?,?)""",
        (u["id"], b.name, b.survey_no, b.acres, b.location, b.lat, b.lng, b.crop, b.soil_type, boundary),
    )
    ex("INSERT INTO irrigation(farm_id) VALUES(?)", (fid,))
    notify(u["id"], f"Registered new land '{b.name}' ({b.acres} acres, Survey {b.survey_no}).", "info")
    return {"id": fid}


class FarmUpdate(BaseModel):
    crop: Optional[str] = None
    soil_type: Optional[str] = None
    boundary_json: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None


@app.put("/api/farms/{fid}")
def update_farm(fid: int, b: FarmUpdate, u=Depends(require_roles("farmer"))):
    farm_for_user(u, fid)
    if b.crop is not None:
        ex("UPDATE farms SET crop = ? WHERE id = ?", (b.crop, fid))
    if b.soil_type is not None:
        ex("UPDATE farms SET soil_type = ? WHERE id = ?", (b.soil_type, fid))
    if b.boundary_json is not None:
        ex("UPDATE farms SET boundary_json = ? WHERE id = ?", (b.boundary_json, fid))
    if b.lat is not None and b.lng is not None:
        ex("UPDATE farms SET lat = ?, lng = ? WHERE id = ?", (b.lat, b.lng, fid))
    return q("SELECT * FROM farms WHERE id = ?", (fid,), one=True)


@app.post("/api/farms/{fid}/document")
async def upload_farm_document(fid: int, file: UploadFile = File(...), u=Depends(require_roles("farmer"))):
    farm_for_user(u, fid)
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in (".pdf", ".png", ".jpg", ".jpeg", ".webp"):
        raise HTTPException(400, "Supported ownership document formats: PDF, PNG, JPG, WEBP")
    safe_name = f"land_doc_{fid}_{secrets.token_hex(4)}{ext}"
    content = await file.read()
    if len(content) > 8 * 1024 * 1024:
        raise HTTPException(400, "File exceeds 8 MB limit")
    with open(os.path.join(UPLOADS_DIR, safe_name), "wb") as fp:
        fp.write(content)
    ex("UPDATE farms SET doc_filename = ?, doc_verified = 0 WHERE id = ?", (safe_name, fid))
    notify(u["id"], f"Ownership document uploaded for farm #{fid}. Pending admin verification.", "info")
    return {"doc_filename": safe_name}


@app.get("/api/uploads/{filename}")
def get_uploaded_file(filename: str):
    clean = os.path.basename(filename)
    path = os.path.join(UPLOADS_DIR, clean)
    if not os.path.isfile(path):
        raise HTTPException(404, "File not found")
    return FileResponse(path)


class PlotIn(BaseModel):
    name: str = Field(min_length=1)
    acres: float = Field(gt=0)
    crop: str = ""
    stage: str = "Vegetative"
    sowing_date: str = ""


@app.post("/api/farms/{fid}/plots")
def add_plot(fid: int, b: PlotIn, u=Depends(require_roles("farmer"))):
    f = farm_for_user(u, fid)
    used = q("SELECT COALESCE(SUM(acres), 0) s FROM plots WHERE farm_id = ?", (fid,), one=True)["s"]
    if used + b.acres > f["acres"] + 1e-6:
        raise HTTPException(400, f"Plots exceed farm area ({f['acres']} acres; {used} already allotted)")
    pid = ex(
        "INSERT INTO plots(farm_id, name, acres, crop, stage, sowing_date) VALUES(?,?,?,?,?,?)",
        (fid, b.name, b.acres, b.crop, b.stage, b.sowing_date),
    )
    return {"id": pid}


class PlotPatch(BaseModel):
    crop: Optional[str] = None
    stage: Optional[str] = None
    health_score: Optional[int] = Field(default=None, ge=0, le=100)


@app.patch("/api/plots/{pid}")
def update_plot(pid: int, b: PlotPatch, u=Depends(require_roles("farmer", "expert"))):
    p = q("SELECT * FROM plots WHERE id = ?", (pid,), one=True)
    if not p:
        raise HTTPException(404, "Plot not found")
    if u["role"] == "farmer":
        farm_for_user(u, p["farm_id"])
    if b.crop is not None:
        ex("UPDATE plots SET crop = ? WHERE id = ?", (b.crop, pid))
    if b.stage is not None:
        ex("UPDATE plots SET stage = ? WHERE id = ?", (b.stage, pid))
    if b.health_score is not None:
        ex("UPDATE plots SET health_score = ? WHERE id = ?", (b.health_score, pid))
    return q("SELECT * FROM plots WHERE id = ?", (pid,), one=True)


# ---------------------------------------------------------------------------
# IoT Sensors & ESP32/MQTT Ingest
# ---------------------------------------------------------------------------
def _sim_readings(fid: int) -> list:
    r = random.Random(fid * 1009 + int(time.time() // 3600))
    m = 44.0
    wl = 72.0
    out = []
    for i in range(24):
        m = round(max(12.0, min(82.0, m + r.uniform(-3.5, 3.0))), 1)
        wl = round(max(18.0, min(95.0, wl + r.uniform(-2.0, 1.8))), 1)
        out.append({
            "t": f"{i:02d}:00",
            "moisture": m,
            "soil_temp": round(24.5 + r.uniform(-2.0, 3.5), 1),
            "air_temp": round(29.0 + r.uniform(-3.5, 5.5), 1),
            "humidity": round(64.0 + r.uniform(-14.0, 18.0), 1),
            "water_level": wl,
            "rain": round(max(0.0, r.uniform(-2.6, 2.2)), 1),
            "ph": round(6.6 + r.uniform(-0.4, 0.5), 2),
        })
    return out


def get_readings_for_farm(fid: int):
    rows = q("SELECT * FROM readings WHERE farm_id = ? ORDER BY id DESC LIMIT 24", (fid,))[::-1]
    if rows:
        for idx, row in enumerate(rows):
            row["t"] = row["ts"][11:16] if len(row["ts"]) >= 16 else str(idx)
        return rows, "device"
    return _sim_readings(fid), "simulated"


@app.get("/api/sensors/{fid}")
def sensors(fid: int, u=Depends(require_roles("farmer", "admin", "expert"))):
    farm_for_user(u, fid)
    data, src = get_readings_for_farm(fid)
    latest = data[-1]
    alerts = []
    if latest["moisture"] < 30:
        alerts.append("Low soil moisture detected (< 30%). Consider activating irrigation.")
    if latest["water_level"] < 25:
        alerts.append("Tank/Canal water reserve is low (< 25%).")
    if latest["ph"] < 5.8 or latest["ph"] > 7.8:
        alerts.append(f"Soil pH ({latest['ph']}) outside optimal 6.0-7.5 range.")
    return {"source": src, "demo": src == "simulated", "data": data, "latest": latest, "alerts": alerts}


class IngestIn(BaseModel):
    farm_id: int
    moisture: float = Field(ge=0, le=100)
    soil_temp: float
    air_temp: float
    humidity: float = Field(ge=0, le=100)
    water_level: float = Field(ge=0, le=100)
    rain: float = 0
    ph: float = Field(default=6.8, ge=0, le=14)


@app.post("/api/ingest")
def ingest_telemetry(b: IngestIn, x_device_key: Optional[str] = Header(None)):
    if x_device_key != DEVICE_KEY:
        raise HTTPException(401, "Bad device key")
    f = q("SELECT * FROM farms WHERE id = ?", (b.farm_id,), one=True)
    if not f:
        raise HTTPException(404, "Unknown farm")
    ex(
        """INSERT INTO readings(farm_id,moisture,soil_temp,air_temp,humidity,water_level,rain,ph,source)
           VALUES(?,?,?,?,?,?,?,?,'device')""",
        (b.farm_id, b.moisture, b.soil_temp, b.air_temp, b.humidity, b.water_level, b.rain, b.ph),
    )
    if b.moisture < 25:
        notify(f["owner_id"], f"IoT Alert: Low soil moisture ({b.moisture}%) at {f['name']}", "alert")
    if b.water_level < 20:
        notify(f["owner_id"], f"IoT Alert: Low water level ({b.water_level}%) at {f['name']}", "alert")
    return {"ok": True}


# ---------------------------------------------------------------------------
# Smart Irrigation
# ---------------------------------------------------------------------------
@app.get("/api/irrigation/{fid}")
def get_irrigation(fid: int, u=Depends(require_roles("farmer", "admin"))):
    farm_for_user(u, fid)
    s = q("SELECT * FROM irrigation WHERE farm_id = ?", (fid,), one=True)
    if not s:
        ex("INSERT INTO irrigation(farm_id) VALUES(?)", (fid,))
        s = q("SELECT * FROM irrigation WHERE farm_id = ?", (fid,), one=True)
    data, src = get_readings_for_farm(fid)
    latest = data[-1]
    logs = q("SELECT * FROM irrigation_log WHERE farm_id = ? ORDER BY id DESC LIMIT 15", (fid,))
    low_water_alert = latest["water_level"] < 25
    return {
        **s,
        "moisture": latest["moisture"],
        "water_level": latest["water_level"],
        "low_water_alert": low_water_alert,
        "source": src,
        "demo": src == "simulated",
        "log": logs,
    }


class PumpControlIn(BaseModel):
    pump: Optional[bool] = None
    threshold: Optional[float] = Field(default=None, ge=5, le=80)
    auto: Optional[bool] = None
    schedule_time: Optional[str] = None
    schedule_enabled: Optional[bool] = None
    emergency_stop: bool = False


@app.post("/api/irrigation/{fid}")
def set_irrigation(fid: int, b: PumpControlIn, u=Depends(require_roles("farmer"))):
    farm_for_user(u, fid)
    if b.emergency_stop:
        ex("UPDATE irrigation SET pump = 0, auto = 0, schedule_enabled = 0, last_updated = CURRENT_TIMESTAMP WHERE farm_id = ?", (fid,))
        ex("INSERT INTO irrigation_log(farm_id, action, liters) VALUES(?,?,0)", (fid, "EMERGENCY MANUAL OVERRIDE: Pump halted, auto & schedule disabled"))
        notify(u["id"], f"Emergency irrigation stop activated on farm #{fid}.", "alert")
    if b.pump is not None:
        liters = 1200 if b.pump else 0
        ex("UPDATE irrigation SET pump = ?, water_used_liters = water_used_liters + ?, last_updated = CURRENT_TIMESTAMP WHERE farm_id = ?", (int(b.pump), liters, fid))
        ex("INSERT INTO irrigation_log(farm_id, action, liters) VALUES(?,?,?)", (fid, "Pump turned ON (remote manual)" if b.pump else "Pump turned OFF (remote manual)", liters))
    if b.threshold is not None:
        ex("UPDATE irrigation SET threshold = ? WHERE farm_id = ?", (b.threshold, fid))
    if b.auto is not None:
        ex("UPDATE irrigation SET auto = ? WHERE farm_id = ?", (int(b.auto), fid))
        ex("INSERT INTO irrigation_log(farm_id, action, liters) VALUES(?,?,0)", (fid, f"Auto-irrigation rule {'ENABLED' if b.auto else 'DISABLED'}"))
    if b.schedule_time is not None:
        ex("UPDATE irrigation SET schedule_time = ? WHERE farm_id = ?", (b.schedule_time, fid))
    if b.schedule_enabled is not None:
        ex("UPDATE irrigation SET schedule_enabled = ? WHERE farm_id = ?", (int(b.schedule_enabled), fid))
        ex("INSERT INTO irrigation_log(farm_id, action, liters) VALUES(?,?,0)", (fid, f"Daily irrigation schedule {'ENABLED' if b.schedule_enabled else 'DISABLED'}"))
    return get_irrigation(fid, u)


@app.post("/api/irrigation/{fid}/auto-check")
def run_auto_irrigation_check(fid: int, u=Depends(require_roles("farmer"))):
    s = get_irrigation(fid, u)
    if s["auto"] and s["moisture"] < s["threshold"] and not s["pump"]:
        if s["water_level"] < 15:
            ex("INSERT INTO irrigation_log(farm_id, action, liters) VALUES(?,?,0)", (fid, "Auto-rule skipped: critically low water level (<15%)"))
        else:
            ex("UPDATE irrigation SET pump = 1, water_used_liters = water_used_liters + 1500 WHERE farm_id = ?", (fid,))
            ex("INSERT INTO irrigation_log(farm_id, action, liters) VALUES(?,?,1500)", (fid, f"Auto-rule triggered: moisture {s['moisture']}% < threshold {s['threshold']}% -> Pump ON"))
    return get_irrigation(fid, u)


# ---------------------------------------------------------------------------
# Smart Monitoring (360 CCTV + Satellite NDVI) & Weather / Harvest
# ---------------------------------------------------------------------------
@app.get("/api/monitor/{fid}")
def monitor_farm(fid: int, u=Depends(require_roles("farmer", "admin"))):
    f = farm_for_user(u, fid)
    r = random.Random(fid * 79 + int(time.time() // 3600))
    kinds = [
        ("Human movement detected near pump shed", "medium", "CAM-1"),
        ("Animal intrusion alert (possible stray cattle/wild boar)", "high", "CAM-2"),
        ("Motion detected at main canal gate", "low", "CAM-3"),
        ("Night-vision IR mode auto-calibrated", "info", "CAM-4"),
        ("Perimeter sweep clear — 360° PTZ patrol complete", "info", "CAM-1"),
    ]
    events = []
    for i in range(6):
        ev, sev, cam = r.choice(kinds)
        events.append({
            "id": i + 1,
            "time": f"{(22 - i * 3) % 24:02d}:{r.randint(10, 55):02d}",
            "camera": cam,
            "event": ev,
            "severity": sev,
        })

    cameras = [
        {"id": "CAM-1", "label": "North Canal Gate 360° PTZ", "status": "simulated_online", "night_vision": True, "pan_deg": 120, "rtsp_placeholder": "rtsp://farm-gateway.local:554/cam1"},
        {"id": "CAM-2", "label": "Plot A Paddy Panoramic", "status": "simulated_online", "night_vision": True, "pan_deg": 245, "rtsp_placeholder": "rtsp://farm-gateway.local:554/cam2"},
        {"id": "CAM-3", "label": "Pump & Solar Inverter Shed", "status": "simulated_online", "night_vision": True, "pan_deg": 45, "rtsp_placeholder": "rtsp://farm-gateway.local:554/cam3"},
        {"id": "CAM-4", "label": "East Perimeter Fence", "status": "simulated_standby", "night_vision": False, "pan_deg": 310, "rtsp_placeholder": "rtsp://farm-gateway.local:554/cam4"},
    ]

    months = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    ndvi_series = []
    base = 0.34
    for m in months:
        base = min(0.86, base + r.uniform(0.05, 0.11))
        ndvi_series.append({
            "month": m,
            "ndvi": round(base, 2),
            "moisture_idx": round(base - 0.12 + r.uniform(-0.04, 0.04), 2),
        })

    eq_status = q("SELECT id, name, type, status, location FROM equipment WHERE assigned_farm_id = ? OR status = 'in-use'", (fid,))
    return {
        "demo": True,
        "note": "SIMULATED MONITORING DATA — Connect RTSP/HLS cameras or Sentinel-2 API key in production.",
        "farm": f,
        "cameras": cameras,
        "events": events,
        "ndvi_series": ndvi_series,
        "ndvi_latest": ndvi_series[-1]["ndvi"],
        "field_changes": [
            {"date": "2026-12-06", "zone": "Plot A (North)", "change": "+8% canopy density (healthy tillering)", "status": "positive"},
            {"date": "2026-12-03", "zone": "Plot B (Northeast edge)", "change": "-4% NDVI dip (possible nitrogen stress)", "status": "watch"},
        ],
        "equipment": eq_status,
    }


@app.post("/api/vision/detect")
async def vision_detect(
    file: UploadFile = File(...),
    session_key: str = Form("cam1"),
    conf: float = Form(0.35),
    u=Depends(current_user),
):
    frame_bytes = await file.read()
    if not frame_bytes:
        raise HTTPException(400, "Empty frame")
    return detect_frame(frame_bytes, session_key=f"{u['id']}_{session_key}", conf_thresh=conf)


@app.get("/api/weather/{fid}")
def weather_forecast(fid: int, u=Depends(require_roles("farmer", "admin"))):
    f = farm_for_user(u, fid)
    r = random.Random(fid * 31 + int(time.time() // 86400))
    days = ["Today", "Tomorrow", "Day 3", "Day 4", "Day 5"]
    conds = ["Partly Cloudy", "Warm & Humid", "Light Showers", "Sunny", "Scattered Clouds"]
    forecast = []
    for d in days:
        c = r.choice(conds)
        hi = round(31 + r.uniform(-2, 4), 1)
        lo = round(22 + r.uniform(-2, 2), 1)
        rain_prob = 65 if "Shower" in c else r.randint(5, 25)
        forecast.append({"day": d, "condition": c, "temp_max": hi, "temp_min": lo, "rain_prob": rain_prob, "wind_kmh": r.randint(6, 18)})
    return {
        "demo": True,
        "note": "Simulated Weather Feed (connect OpenWeatherMap / Open-Meteo API for live station data).",
        "location": f["location"],
        "current": forecast[0],
        "forecast": forecast,
        "alerts": [
            "Moderate humidity (68%) — monitor Paddy for Blast/Sheath Blight.",
            "Wind window < 12 km/h between 06:30–09:30 AM ideal for drone spraying.",
        ],
    }


@app.get("/api/harvest/{fid}")
def harvest_estimation(fid: int, u=Depends(require_roles("farmer", "admin"))):
    f = farm_for_user(u, fid)
    plots = q("SELECT * FROM plots WHERE farm_id = ?", (fid,))
    yield_per_acre_kg = {"paddy": 2400, "maize": 2600, "cotton": 950, "chilli": 1800, "groundnut": 1100}
    price_per_kg = {"paddy": 23.5, "maize": 21.0, "cotton": 68.0, "chilli": 145.0, "groundnut": 62.0}

    breakdown = []
    total_kg = 0.0
    total_rev = 0.0
    if not plots:
        plots = [{"name": f["name"], "acres": f["acres"], "crop": f["crop"] or "Paddy", "health_score": 85}]
    for p in plots:
        ck = (p["crop"] or f["crop"] or "Paddy").strip().lower()
        base_y = yield_per_acre_kg.get(ck, 1800)
        factor = (p.get("health_score") or 85) / 100.0
        est_kg = round(p["acres"] * base_y * factor, 1)
        rate = price_per_kg.get(ck, 25.0)
        est_rev = round(est_kg * rate, 0)
        total_kg += est_kg
        total_rev += est_rev
        breakdown.append({"plot": p["name"], "crop": p["crop"] or f["crop"], "acres": p["acres"], "health_score": p.get("health_score", 85), "est_kg": est_kg, "est_revenue": est_rev})

    exp = q("SELECT COALESCE(SUM(amount), 0) s FROM expenses WHERE farm_id = ?", (fid,), one=True)["s"]
    return {
        "demo": True,
        "farm": f["name"],
        "total_estimated_kg": round(total_kg, 1),
        "estimated_revenue_inr": round(total_rev, 0),
        "total_expenses_inr": round(exp, 0),
        "estimated_net_profit_inr": round(total_rev - exp, 0),
        "plots": breakdown,
    }


# ---------------------------------------------------------------------------
# AI Crop Advisory, Photo Disease Detection & Expert Verification + AgroBot
# ---------------------------------------------------------------------------
@app.post("/api/advisory")
async def create_advisory(
    request: Request,
    u=Depends(current_user),
):
    ctype = request.headers.get("content-type", "")
    image_bytes = None
    photo_filename = ""
    escalate = False

    if "multipart/form-data" in ctype:
        form = await request.form()
        crop = str(form.get("crop", ""))
        soil = str(form.get("soil", ""))
        season = str(form.get("season", ""))
        question = str(form.get("question", ""))
        farm_id_raw = form.get("farm_id")
        farm_id = int(farm_id_raw) if farm_id_raw else None
        escalate = str(form.get("escalate_to_expert", "")).lower() in ("true", "1", "yes", "on")
        up = form.get("file")
        if up and getattr(up, "filename", ""):
            ext = os.path.splitext(up.filename)[1].lower() or ".jpg"
            if ext not in (".png", ".jpg", ".jpeg", ".webp"):
                raise HTTPException(400, "Please upload a valid PNG/JPG/WEBP crop photo")
            image_bytes = await up.read()
            photo_filename = f"crop_{u['id']}_{secrets.token_hex(4)}{ext}"
            with open(os.path.join(UPLOADS_DIR, photo_filename), "wb") as fp:
                fp.write(image_bytes)
    else:
        body = await request.json()
        crop = str(body.get("crop", ""))
        soil = str(body.get("soil", ""))
        season = str(body.get("season", ""))
        question = str(body.get("question", ""))
        farm_id = body.get("farm_id")
        escalate = bool(body.get("escalate_to_expert", False))

    res = generate_advisory(crop, soil, season, question, image_bytes)
    cv = res.get("cv_analysis")
    diag = cv["diagnosis"] if cv else (res["advice"][0][:140] if res["advice"] else "General Crop Guidance")
    conf = cv["confidence"] if cv else 0.78
    status = "pending_expert" if (escalate or image_bytes) else "ai_generated"

    aid = ex(
        """INSERT INTO advisories(farmer_id,farm_id,crop,soil,season,question,photo_filename,ai_diagnosis,ai_confidence,recommended_action,status)
           VALUES(?,?,?,?,?,?,?,?,?,?,?)""",
        (u["id"], farm_id, crop, soil, season, question, photo_filename, diag, conf, "\n".join(res["advice"]), status),
    )

    if status == "pending_expert":
        experts = q("SELECT id FROM users WHERE role = 'expert' AND active = 1")
        for exp in experts:
            notify(exp["id"], f"Advisory #{aid} ({crop or 'Crop'}) submitted by {u['name']} for expert verification.", "alert")

    return {"id": aid, "status": status, "photo_filename": photo_filename, **res}


@app.get("/api/advisories")
def list_advisories(status: str = "", u=Depends(current_user)):
    base = """SELECT a.*, u.name as farmer_name, f.name as farm_name, e.name as expert_name
              FROM advisories a
              JOIN users u ON u.id = a.farmer_id
              LEFT JOIN farms f ON f.id = a.farm_id
              LEFT JOIN users e ON e.id = a.expert_id"""
    if u["role"] in ("expert", "admin"):
        if status:
            return q(base + " WHERE a.status = ? ORDER BY a.id DESC", (status,))
        return q(base + " ORDER BY a.id DESC")
    return q(base + " WHERE a.farmer_id = ? ORDER BY a.id DESC", (u["id"],))


class VerifyAdvisoryIn(BaseModel):
    expert_notes: str = Field(min_length=3)
    verified_prescription: str = Field(min_length=3)


@app.patch("/api/advisories/{aid}/verify")
def verify_advisory(aid: int, b: VerifyAdvisoryIn, u=Depends(require_roles("expert"))):
    adv = q("SELECT * FROM advisories WHERE id = ?", (aid,), one=True)
    if not adv:
        raise HTTPException(404, "Advisory not found")
    ex(
        "UPDATE advisories SET status = 'verified', expert_id = ?, expert_notes = ?, verified_prescription = ? WHERE id = ?",
        (u["id"], b.expert_notes, b.verified_prescription, aid),
    )
    notify(adv["farmer_id"], f"Dr. {u['name']} verified Advisory #{aid}: {b.verified_prescription[:80]}", "info")
    return {"ok": True}


class ChatIn(BaseModel):
    message: str = Field(min_length=1)
    lang: str = "en"


@app.post("/api/chat")
def chat_agrobot(b: ChatIn, u=Depends(current_user)):
    farms = q("SELECT name, crop, acres FROM farms WHERE owner_id = ?", (u["id"],))
    ctx = f"(Your farms: {', '.join(f['name'] + ' - ' + f['crop'] for f in farms)})" if farms else ""
    return {"reply": agrobot_reply(b.message, b.lang, ctx), "demo": True}


# ---------------------------------------------------------------------------
# Crop Calendar
# ---------------------------------------------------------------------------
@app.get("/api/calendar")
def get_calendar(farm_id: Optional[int] = None, u=Depends(require_roles("farmer", "expert", "admin"))):
    if farm_id:
        farm_for_user(u, farm_id)
        return q("SELECT c.*, f.name as farm_name FROM crop_calendar c JOIN farms f ON f.id = c.farm_id WHERE c.farm_id = ? ORDER BY c.start_date", (farm_id,))
    if u["role"] in ("admin", "expert"):
        return q("SELECT c.*, f.name as farm_name FROM crop_calendar c JOIN farms f ON f.id = c.farm_id ORDER BY c.start_date")
    return q("SELECT c.*, f.name as farm_name FROM crop_calendar c JOIN farms f ON f.id = c.farm_id WHERE f.owner_id = ? ORDER BY c.start_date", (u["id"],))


class CalendarIn(BaseModel):
    farm_id: int
    crop: str = Field(min_length=2)
    stage: str = Field(min_length=2)
    start_date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    end_date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    task: str = Field(min_length=2)


@app.post("/api/calendar")
def add_calendar_task(b: CalendarIn, u=Depends(require_roles("farmer", "expert"))):
    if u["role"] == "farmer":
        farm_for_user(u, b.farm_id)
    cid = ex(
        "INSERT INTO crop_calendar(farm_id,crop,stage,start_date,end_date,task) VALUES(?,?,?,?,?,?)",
        (b.farm_id, b.crop, b.stage, b.start_date, b.end_date, b.task),
    )
    return {"id": cid}


class CalendarPatch(BaseModel):
    status: str = Field(pattern="^(scheduled|in_progress|completed)$")


@app.patch("/api/calendar/{cid}")
def patch_calendar_task(cid: int, b: CalendarPatch, u=Depends(require_roles("farmer", "expert"))):
    ex("UPDATE crop_calendar SET status = ? WHERE id = ?", (b.status, cid))
    return {"ok": True}


# ---------------------------------------------------------------------------
# Providers (Workers & Drone Operators) & Bookings
# ---------------------------------------------------------------------------
SERVICES = {
    "drone": ("spraying", "mapping", "crop health survey", "seeding"),
    "worker": ("planting", "harvesting", "irrigation", "fertilizer application", "field maintenance", "general labour"),
}


@app.get("/api/providers/{kind}")
def list_providers(
    kind: str,
    date: str = "",
    skill: str = "",
    verified_only: bool = False,
    max_rate: Optional[float] = None,
    u=Depends(require_roles("farmer", "admin")),
):
    if kind not in ("worker", "drone"):
        raise HTTPException(404, "kind must be worker or drone")
    rows = q(
        "SELECT id,uid,name,location,experience_years,rate,skills,rating,verified,available FROM users WHERE role = ? AND active = 1",
        (kind,),
    )
    out = []
    for r in rows:
        if verified_only and not r["verified"]:
            continue
        if max_rate is not None and r["rate"] > max_rate:
            continue
        if skill and skill.lower() not in (r["skills"] or "").lower():
            continue
        booked_count = (
            q("SELECT COUNT(*) n FROM bookings WHERE provider_id = ? AND date = ? AND status IN ('pending','accepted')", (r["id"], date), one=True)["n"]
            if date else 0
        )
        r["slot_available"] = bool(r["available"]) and booked_count < 3
        r["available_slots"] = max(0, 3 - booked_count)
        r["completed_jobs"] = q("SELECT COUNT(*) n FROM bookings WHERE provider_id = ? AND status = 'completed'", (r["id"],), one=True)["n"]
        out.append(r)
    return out


class BookIn(BaseModel):
    kind: str
    provider_id: int
    farm_id: int
    plot_id: Optional[int] = None
    service: str = Field(min_length=2)
    date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    time_slot: str = "07:30 AM"
    qty: float = Field(gt=0, le=1000)
    compliance: bool = False
    notes: str = ""


@app.post("/api/bookings")
def create_booking(b: BookIn, u=Depends(require_roles("farmer"))):
    if b.kind not in SERVICES:
        raise HTTPException(400, "kind must be worker or drone")
    if b.service.lower() not in SERVICES[b.kind]:
        raise HTTPException(400, "Service must be one of: " + ", ".join(SERVICES[b.kind]))
    f = farm_for_user(u, b.farm_id)
    if b.date < time.strftime("%Y-%m-%d"):
        raise HTTPException(400, "Booking date cannot be in the past")
    p = q("SELECT * FROM users WHERE id = ? AND role = ? AND active = 1", (b.provider_id, b.kind), one=True)
    if not p:
        raise HTTPException(404, "Provider not found")
    if b.kind == "drone" and not b.compliance:
        raise HTTPException(400, "Drone compliance & safety checklist must be confirmed (airspace, no-fly zone, wind, chemical approval)")
    if b.kind == "drone" and b.qty > f["acres"]:
        raise HTTPException(400, f"Requested acres ({b.qty}) exceed farm area ({f['acres']} acres)")
    cnt = q("SELECT COUNT(*) n FROM bookings WHERE provider_id = ? AND date = ? AND status IN ('pending','accepted')", (p["id"], b.date), one=True)["n"]
    if cnt >= 3:
        raise HTTPException(409, "Provider is fully booked on that date")

    price = round(p["rate"] * b.qty, 2)
    bid = ex(
        """INSERT INTO bookings(kind,farmer_id,provider_id,farm_id,plot_id,service,date,time_slot,qty,price,compliance,notes)
           VALUES(?,?,?,?,?,?,?,?,?,?,?,?)""",
        (b.kind, u["id"], p["id"], b.farm_id, b.plot_id, b.service.lower(), b.date, b.time_slot, b.qty, price, int(b.compliance), b.notes),
    )
    ex(
        "INSERT INTO payments(user_id,kind,reference_id,amount,status) VALUES(?,?,?,?,?)",
        (u["id"], f"{b.kind}_booking", f"BK-{bid}", price, "escrow_demo"),
    )
    notify(p["id"], f"New {b.kind} booking #{bid} ({b.service}) for {b.date} at {f['name']}.", "info")
    return {"id": bid, "price": price}


@app.get("/api/bookings")
def list_bookings(u=Depends(current_user)):
    base = """SELECT b.*, f.name AS farm, f.location AS farm_location, pl.name AS plot_name,
                     fu.name AS farmer, pu.name AS provider, pu.phone AS provider_phone
              FROM bookings b
              JOIN farms f ON f.id = b.farm_id
              LEFT JOIN plots pl ON pl.id = b.plot_id
              JOIN users fu ON fu.id = b.farmer_id
              JOIN users pu ON pu.id = b.provider_id"""
    if u["role"] == "admin":
        return q(base + " ORDER BY b.id DESC")
    col = "b.farmer_id" if u["role"] == "farmer" else "b.provider_id" if u["role"] in ("worker", "drone") else None
    if not col:
        raise HTTPException(403, "Access denied for your role")
    return q(base + f" WHERE {col} = ? ORDER BY b.id DESC", (u["id"],))


class BookingPatch(BaseModel):
    status: str
    report: str = ""


@app.patch("/api/bookings/{bid}")
def update_booking(bid: int, b: BookingPatch, u=Depends(require_roles("worker", "drone", "admin"))):
    bk = q("SELECT * FROM bookings WHERE id = ?", (bid,), one=True)
    if not bk:
        raise HTTPException(404, "Booking not found")
    if u["role"] != "admin" and bk["provider_id"] != u["id"]:
        raise HTTPException(403, "Not your booking")
    allowed = {"pending": ("accepted", "rejected"), "accepted": ("completed",)}.get(bk["status"], ())
    if b.status not in allowed:
        raise HTTPException(400, f"Cannot change status from {bk['status']} to {b.status}")
    if b.status == "completed" and len(b.report.strip()) < 5:
        raise HTTPException(400, "Completion report (min 5 characters) is required")
    ex("UPDATE bookings SET status = ?, report = ? WHERE id = ?", (b.status, b.report, bid))
    if b.status == "completed":
        cat = "Drone" if bk["kind"] == "drone" else "Labor"
        ex(
            "INSERT INTO expenses(farmer_id,farm_id,category,description,amount,date) VALUES(?,?,?,?,?,?)",
            (bk["farmer_id"], bk["farm_id"], cat, f"{bk['service'].title()} (Booking #{bid})", bk["price"], bk["date"]),
        )
    notify(bk["farmer_id"], f"Booking #{bid} ({bk['service']}) marked as {b.status}.", "info")
    return {"ok": True}


# ---------------------------------------------------------------------------
# Equipment Manager
# ---------------------------------------------------------------------------
@app.get("/api/equipment")
def list_equipment(u=Depends(require_roles("equipment", "admin", "farmer"))):
    return q(
        """SELECT e.*, f.name AS assigned_farm_name
           FROM equipment e
           LEFT JOIN farms f ON f.id = e.assigned_farm_id
           ORDER BY e.id"""
    )


class EquipmentCreate(BaseModel):
    name: str = Field(min_length=2)
    type: str = Field(min_length=2)
    location: str = Field(min_length=2)
    hourly_rate: float = Field(default=300, ge=0)
    next_service_date: str = ""
    notes: str = ""


@app.post("/api/equipment")
def add_equipment(b: EquipmentCreate, u=Depends(require_roles("equipment", "admin"))):
    eid = ex(
        "INSERT INTO equipment(name,type,status,location,hourly_rate,next_service_date,notes) VALUES(?,?,'available',?,?,?,?)",
        (b.name, b.type, b.location, b.hourly_rate, b.next_service_date, b.notes),
    )
    ex("INSERT INTO equipment_logs(equipment_id, action, performed_by) VALUES(?,?,?)", (eid, f"Added {b.name} to fleet", u["name"]))
    return {"id": eid}


class EquipmentPatch(BaseModel):
    status: Optional[str] = Field(default=None, pattern="^(available|in-use|maintenance)$")
    assigned_farm_id: Optional[int] = None
    notes: Optional[str] = None
    next_service_date: Optional[str] = None


@app.patch("/api/equipment/{eid}")
def update_equipment(eid: int, b: EquipmentPatch, u=Depends(require_roles("equipment", "admin"))):
    eq = q("SELECT * FROM equipment WHERE id = ?", (eid,), one=True)
    if not eq:
        raise HTTPException(404, "Equipment not found")
    actions = []
    if b.status is not None:
        ex("UPDATE equipment SET status = ? WHERE id = ?", (b.status, eid))
        actions.append(f"Status -> {b.status}")
    if b.assigned_farm_id is not None:
        val = None if b.assigned_farm_id == 0 else b.assigned_farm_id
        ex("UPDATE equipment SET assigned_farm_id = ? WHERE id = ?", (val, eid))
        actions.append(f"Assigned farm -> {val or 'Depot'}")
    if b.notes is not None:
        ex("UPDATE equipment SET notes = ? WHERE id = ?", (b.notes, eid))
    if b.next_service_date is not None:
        ex("UPDATE equipment SET next_service_date = ? WHERE id = ?", (b.next_service_date, eid))
    if actions:
        ex("INSERT INTO equipment_logs(equipment_id, action, performed_by) VALUES(?,?,?)", (eid, "; ".join(actions), u["name"]))
    return {"ok": True}


@app.get("/api/equipment/{eid}/logs")
def equipment_logs(eid: int, u=Depends(require_roles("equipment", "admin"))):
    return q("SELECT * FROM equipment_logs WHERE equipment_id = ? ORDER BY id DESC LIMIT 20", (eid,))


# ---------------------------------------------------------------------------
# Expenses & Downloadable Reports
# ---------------------------------------------------------------------------
@app.get("/api/expenses")
def list_expenses(farm_id: Optional[int] = None, u=Depends(require_roles("farmer", "admin"))):
    if farm_id:
        farm_for_user(u, farm_id)
        rows = q("SELECT e.*, f.name AS farm_name FROM expenses e JOIN farms f ON f.id = e.farm_id WHERE e.farm_id = ? ORDER BY e.date DESC, e.id DESC", (farm_id,))
    elif u["role"] == "admin":
        rows = q("SELECT e.*, f.name AS farm_name FROM expenses e JOIN farms f ON f.id = e.farm_id ORDER BY e.date DESC, e.id DESC")
    else:
        rows = q("SELECT e.*, f.name AS farm_name FROM expenses e JOIN farms f ON f.id = e.farm_id WHERE e.farmer_id = ? ORDER BY e.date DESC, e.id DESC", (u["id"],))
    by_cat = {}
    for r in rows:
        by_cat[r["category"]] = round(by_cat.get(r["category"], 0) + r["amount"], 2)
    return {"items": rows, "total": round(sum(r["amount"] for r in rows), 2), "by_category": by_cat}


class ExpenseIn(BaseModel):
    farm_id: int
    category: str = Field(min_length=2)
    description: str = Field(min_length=2)
    amount: float = Field(gt=0)
    date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")


@app.post("/api/expenses")
def add_expense(b: ExpenseIn, u=Depends(require_roles("farmer"))):
    farm_for_user(u, b.farm_id)
    eid = ex(
        "INSERT INTO expenses(farmer_id,farm_id,category,description,amount,date) VALUES(?,?,?,?,?,?)",
        (u["id"], b.farm_id, b.category, b.description, b.amount, b.date),
    )
    return {"id": eid}


@app.delete("/api/expenses/{eid}")
def delete_expense(eid: int, u=Depends(require_roles("farmer"))):
    row = q("SELECT * FROM expenses WHERE id = ? AND farmer_id = ?", (eid, u["id"]), one=True)
    if not row:
        raise HTTPException(404, "Expense not found")
    ex("DELETE FROM expenses WHERE id = ?", (eid,))
    return {"ok": True}


@app.get("/api/report.csv")
def report_csv(u=Depends(current_user)):
    rows = list_bookings(u)
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["id", "kind", "farm", "service", "date", "qty", "price_inr", "status", "provider", "report"])
    for r in rows:
        w.writerow([r["id"], r["kind"], r["farm"], r["service"], r["date"], r["qty"], r["price"], r["status"], r["provider"], r["report"]])
    return Response(buf.getvalue(), media_type="text/csv", headers={"Content-Disposition": "attachment; filename=agroconnect-report.csv"})


@app.get("/api/summary-report")
def summary_report(u=Depends(require_roles("farmer", "admin"))):
    farms = list_farms(u)
    bookings = list_bookings(u)
    expenses = list_expenses(None, u)
    return {
        "generated_at": time.strftime("%Y-%m-%d %H:%M:%S"),
        "user": pub_user(u),
        "farms_count": len(farms),
        "total_acres": sum(f["acres"] for f in farms),
        "farms": farms,
        "bookings_count": len(bookings),
        "expenses_total": expenses["total"],
        "expenses_by_category": expenses["by_category"],
    }


# ---------------------------------------------------------------------------
# Crop Marketplace & Buyer Inquiries
# ---------------------------------------------------------------------------
class ListingIn(BaseModel):
    crop: str = Field(min_length=2)
    variety: str = ""
    qty_kg: float = Field(gt=0)
    price_per_kg: float = Field(gt=0)
    location: str = Field(min_length=2)
    quality_grade: str = "Grade A"
    contact: str = "Platform Escrow"


@app.get("/api/market")
def list_market(search: str = "", u=Depends(current_user)):
    rows = q(
        """SELECT m.*, u.name AS seller,
                  (SELECT COUNT(*) FROM market_inquiries mi WHERE mi.listing_id = m.id) AS inquiry_count
           FROM market m JOIN users u ON u.id = m.seller_id
           WHERE m.crop LIKE ? OR m.location LIKE ? OR m.variety LIKE ?
           ORDER BY m.id DESC""",
        (f"%{search}%",) * 3,
    )
    return rows


@app.post("/api/market")
def create_listing(b: ListingIn, u=Depends(require_roles("farmer"))):
    mid = ex(
        "INSERT INTO market(seller_id,crop,variety,qty_kg,price_per_kg,location,quality_grade,contact) VALUES(?,?,?,?,?,?,?,?)",
        (u["id"], b.crop, b.variety, b.qty_kg, b.price_per_kg, b.location, b.quality_grade, b.contact),
    )
    return {"id": mid}


@app.get("/api/market/{mid}/inquiries")
def list_inquiries(mid: int, u=Depends(current_user)):
    return q("SELECT * FROM market_inquiries WHERE listing_id = ? ORDER BY id DESC", (mid,))


class InquiryIn(BaseModel):
    buyer_name: str = Field(min_length=2)
    buyer_contact: str = Field(min_length=3)
    offer_price_per_kg: float = Field(gt=0)
    qty_kg: float = Field(gt=0)
    message: str = ""


@app.post("/api/market/{mid}/inquiries")
def create_inquiry(mid: int, b: InquiryIn, u=Depends(current_user)):
    listing = q("SELECT * FROM market WHERE id = ?", (mid,), one=True)
    if not listing:
        raise HTTPException(404, "Listing not found")
    iid = ex(
        "INSERT INTO market_inquiries(listing_id,buyer_name,buyer_contact,offer_price_per_kg,qty_kg,message) VALUES(?,?,?,?,?,?)",
        (mid, b.buyer_name, b.buyer_contact, b.offer_price_per_kg, b.qty_kg, b.message),
    )
    notify(listing["seller_id"], f"New buyer offer from {b.buyer_name}: ₹{b.offer_price_per_kg}/kg for {b.qty_kg} kg {listing['crop']}.", "info")
    return {"id": iid}


class InquiryStatus(BaseModel):
    status: str = Field(pattern="^(accepted|declined)$")


@app.patch("/api/market/inquiries/{iid}")
def update_inquiry(iid: int, b: InquiryStatus, u=Depends(require_roles("farmer"))):
    ex("UPDATE market_inquiries SET status = ? WHERE id = ?", (b.status, iid))
    return {"ok": True}


# ---------------------------------------------------------------------------
# Subscriptions, Plans & Payments
# ---------------------------------------------------------------------------
@app.get("/api/plans")
def list_plans(u=Depends(current_user)):
    return q("SELECT * FROM plans ORDER BY price")


@app.post("/api/subscribe/{plan}")
def subscribe_plan(plan: str, u=Depends(require_roles("farmer"))):
    p = q("SELECT * FROM plans WHERE id = ?", (plan,), one=True)
    if not p:
        raise HTTPException(404, "Subscription plan not found")
    ex("UPDATE users SET plan = ? WHERE id = ?", (plan, u["id"]))
    ex(
        "INSERT INTO payments(user_id,kind,reference_id,amount,plan_id,status,mode) VALUES(?,?,?,?,?,?,?)",
        (u["id"], "subscription", f"SUB-{plan}-{int(time.time())}", p["price"], plan, "completed_demo", "SIMULATED_GATEWAY"),
    )
    notify(u["id"], f"Subscribed to {plan} plan (₹{p['price']}/mo — simulated checkout, no real charge).", "info")
    return {"plan": plan, "price": p["price"]}


class PlanUpdate(BaseModel):
    price: float = Field(ge=0)
    max_farms: Optional[int] = Field(default=None, ge=1)
    service_fee_pct: Optional[float] = Field(default=None, ge=0, le=50)


@app.put("/api/plans/{plan}")
def update_plan(plan: str, b: PlanUpdate, u=Depends(require_roles("admin"))):
    if not q("SELECT 1 FROM plans WHERE id = ?", (plan,), one=True):
        raise HTTPException(404, "Plan not found")
    ex("UPDATE plans SET price = ? WHERE id = ?", (b.price, plan))
    if b.max_farms is not None:
        ex("UPDATE plans SET max_farms = ? WHERE id = ?", (b.max_farms, plan))
    if b.service_fee_pct is not None:
        ex("UPDATE plans SET service_fee_pct = ? WHERE id = ?", (b.service_fee_pct, plan))
    return {"ok": True}


@app.get("/api/payments")
def list_payments(u=Depends(current_user)):
    if u["role"] == "admin":
        return q("SELECT p.*, u.name AS user_name, u.uid FROM payments p JOIN users u ON u.id = p.user_id ORDER BY p.id DESC")
    return q("SELECT * FROM payments WHERE user_id = ? ORDER BY id DESC", (u["id"],))


# ---------------------------------------------------------------------------
# Notifications, Complaints & Admin Platform Governance
# ---------------------------------------------------------------------------
@app.get("/api/notifications")
def list_notifications(u=Depends(current_user)):
    return q("SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 40", (u["id"],))


@app.post("/api/notifications/read-all")
def mark_notifications_read(u=Depends(current_user)):
    ex("UPDATE notifications SET is_read = 1 WHERE user_id = ?", (u["id"],))
    return {"ok": True}


class EmergencyIn(BaseModel):
    message: str = Field(min_length=3)


@app.post("/api/notifications/emergency")
def send_emergency(b: EmergencyIn, u=Depends(current_user)):
    admins = q("SELECT id FROM users WHERE role = 'admin'")
    for a in admins:
        notify(a["id"], f"EMERGENCY from {u['name']} ({u['uid']}): {b.message}", "emergency")
    notify(u["id"], f"Emergency SOS dispatched: {b.message}", "emergency")
    return {"ok": True}


@app.get("/api/complaints")
def list_complaints(u=Depends(current_user)):
    if u["role"] == "admin":
        return q("SELECT c.*, u.name AS user_name, u.uid, u.role FROM complaints c JOIN users u ON u.id = c.user_id ORDER BY c.id DESC")
    return q("SELECT * FROM complaints WHERE user_id = ? ORDER BY id DESC", (u["id"],))


class ComplaintIn(BaseModel):
    subject: str = Field(min_length=3)
    category: str = "Service"
    description: str = Field(min_length=5)


@app.post("/api/complaints")
def file_complaint(b: ComplaintIn, u=Depends(current_user)):
    cid = ex("INSERT INTO complaints(user_id,subject,category,description) VALUES(?,?,?,?)", (u["id"], b.subject, b.category, b.description))
    for a in q("SELECT id FROM users WHERE role = 'admin'"):
        notify(a["id"], f"New complaint #{cid} from {u['name']}: {b.subject}", "alert")
    return {"id": cid}


class ComplaintReply(BaseModel):
    status: str = Field(pattern="^(open|in_review|resolved)$")
    admin_reply: str = Field(min_length=2)


@app.patch("/api/complaints/{cid}")
def resolve_complaint(cid: int, b: ComplaintReply, u=Depends(require_roles("admin"))):
    c = q("SELECT * FROM complaints WHERE id = ?", (cid,), one=True)
    if not c:
        raise HTTPException(404, "Complaint not found")
    ex("UPDATE complaints SET status = ?, admin_reply = ? WHERE id = ?", (b.status, b.admin_reply, cid))
    notify(c["user_id"], f"Admin updated complaint #{cid} ({b.status}): {b.admin_reply}", "info")
    return {"ok": True}


@app.get("/api/admin/stats")
def admin_stats(u=Depends(require_roles("admin"))):
    cnt = lambda sql: q(sql, one=True)["n"]
    role_counts = q("SELECT role, COUNT(*) AS count FROM users GROUP BY role")
    return {
        "users": cnt("SELECT COUNT(*) n FROM users"),
        "farms": cnt("SELECT COUNT(*) n FROM farms"),
        "acres": round(cnt("SELECT COALESCE(SUM(acres), 0) n FROM farms"), 1),
        "bookings": cnt("SELECT COUNT(*) n FROM bookings"),
        "open_complaints": cnt("SELECT COUNT(*) n FROM complaints WHERE status != 'resolved'"),
        "pending_advisories": cnt("SELECT COUNT(*) n FROM advisories WHERE status = 'pending_expert'"),
        "revenue_bookings": round(cnt("SELECT COALESCE(SUM(price), 0) n FROM bookings WHERE status = 'completed'"), 0),
        "revenue_payments": round(cnt("SELECT COALESCE(SUM(amount), 0) n FROM payments"), 0),
        "role_breakdown": role_counts,
    }


@app.get("/api/admin/users")
def admin_users(search: str = "", role: str = "", u=Depends(require_roles("admin"))):
    sql = "SELECT * FROM users WHERE (name LIKE ? OR uid LIKE ? OR role LIKE ?)"
    params = [f"%{search}%"] * 3
    if role:
        sql += " AND role = ?"
        params.append(role)
    sql += " ORDER BY id"
    return [pub_user(x) for x in q(sql, tuple(params))]


@app.patch("/api/admin/users/{uid}")
def admin_toggle_user(uid: int, action: str = "toggle_active", u=Depends(require_roles("admin"))):
    if action == "toggle_active":
        if uid == u["id"]:
            raise HTTPException(400, "Cannot disable yourself")
        ex("UPDATE users SET active = 1 - active WHERE id = ?", (uid,))
        ex("DELETE FROM sessions WHERE user_id = ?", (uid,))
    elif action == "toggle_verified":
        ex("UPDATE users SET verified = 1 - verified WHERE id = ?", (uid,))
    else:
        raise HTTPException(400, "Unsupported action")
    return {"ok": True}


@app.patch("/api/admin/farms/{fid}/verify")
def admin_verify_farm(fid: int, u=Depends(require_roles("admin"))):
    f = q("SELECT * FROM farms WHERE id = ?", (fid,), one=True)
    if not f:
        raise HTTPException(404, "Farm not found")
    new_val = 0 if f["doc_verified"] else 1
    ex("UPDATE farms SET doc_verified = ? WHERE id = ?", (new_val, fid))
    notify(f["owner_id"], f"Land registration for '{f['name']}' verification status: {'VERIFIED' if new_val else 'PENDING'}.", "info")
    return {"doc_verified": new_val}


class BroadcastIn(BaseModel):
    role: str = "all"
    message: str = Field(min_length=3)


@app.post("/api/admin/broadcast")
def admin_broadcast(b: BroadcastIn, u=Depends(require_roles("admin"))):
    targets = q("SELECT id FROM users" + ("" if b.role == "all" else " WHERE role = ?"), () if b.role == "all" else (b.role,))
    for t in targets:
        notify(t["id"], f"[Platform Broadcast] {b.message}", "info")
    return {"sent": len(targets)}


# ---------------------------------------------------------------------------
# Frontend Static Serving (Vite dist if built, else fallback frontend/index.html)
# ---------------------------------------------------------------------------
if os.path.isdir(os.path.join(DIST_DIR, "assets")):
    app.mount("/assets", StaticFiles(directory=os.path.join(DIST_DIR, "assets")), name="assets")
elif os.path.isdir(FRONTEND_DIR):
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIR), name="assets")


@app.get("/{full_path:path}")
def serve_spa(full_path: str):
    if full_path.startswith("api/"):
        raise HTTPException(404, "API route not found")
    dist_file = os.path.join(DIST_DIR, full_path)
    if full_path and os.path.isfile(dist_file):
        return FileResponse(dist_file)
    dist_index = os.path.join(DIST_DIR, "index.html")
    if os.path.isfile(dist_index):
        return FileResponse(dist_index)
    return FileResponse(os.path.join(FRONTEND_DIR, "index.html"))
