"""Comprehensive end-to-end API & workflow test suite for AGROCONNECT."""
import io
import os
import sys
import tempfile
import unittest

from PIL import Image

os.environ["DB_PATH"] = tempfile.mktemp(suffix=".db")
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend")))

from fastapi.testclient import TestClient  # noqa: E402
from main import app  # noqa: E402


class AgroConnectTestSuite(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)
        cls.client.__enter__()

    @classmethod
    def tearDownClass(cls):
        cls.client.__exit__(None, None, None)

    def login(self, uid: str, pw: str) -> dict:
        r = self.client.post("/api/login", json={"user_id": uid, "password": pw})
        self.assertEqual(r.status_code, 200, r.text)
        return {"Authorization": f"Bearer {r.json()['token']}"}

    def test_01_all_six_demo_logins_and_rbac(self):
        accounts = [
            ("FARM001", "Farm@123", "farmer"),
            ("WORK001", "Work@123", "worker"),
            ("EXP001", "Expert@123", "expert"),
            ("DRONE001", "Drone@123", "drone"),
            ("EQ001", "Equip@123", "equipment"),
            ("ADMIN001", "Admin@123", "admin"),
        ]
        for uid, pw, role in accounts:
            h = self.login(uid, pw)
            me = self.client.get("/api/me", headers=h)
            self.assertEqual(me.status_code, 200)
            self.assertEqual(me.json()["role"], role)

        self.assertEqual(self.client.post("/api/login", json={"user_id": "FARM001", "password": "wrong"}).status_code, 401)
        w = self.login("WORK001", "Work@123")
        self.assertEqual(self.client.get("/api/farms", headers=w).status_code, 403)
        self.assertEqual(self.client.get("/api/admin/stats", headers=self.login("FARM001", "Farm@123")).status_code, 403)

    def test_02_land_registration_doc_upload_and_plots(self):
        f = self.login("FARM001", "Farm@123")
        # Invalid acreage
        self.assertEqual(
            self.client.post("/api/farms", headers=f, json={"name": "Bad", "survey_no": "1", "acres": -5, "location": "AP", "lat": 16, "lng": 81}).status_code,
            422,
        )
        # Register 3rd farm (PRO plan allows up to 5)
        r = self.client.post(
            "/api/farms",
            headers=f,
            json={"name": "Akiveedu Aquaculture Edge", "survey_no": "SY-99", "acres": 6.0, "location": "Akiveedu, AP", "lat": 16.58, "lng": 81.38, "crop": "Paddy"},
        )
        self.assertEqual(r.status_code, 200, r.text)
        fid = r.json()["id"]

        # Upload ownership document
        buf = io.BytesIO()
        Image.new("RGB", (60, 60), color=(30, 140, 50)).save(buf, format="PNG")
        buf.seek(0)
        up = self.client.post(f"/api/farms/{fid}/document", headers=f, files={"file": ("deed.png", buf, "image/png")})
        self.assertEqual(up.status_code, 200, up.text)
        fname = up.json()["doc_filename"]
        self.assertEqual(self.client.get(f"/api/uploads/{fname}").status_code, 200)

        # Plot allotment limit check
        self.assertEqual(self.client.post(f"/api/farms/{fid}/plots", headers=f, json={"name": "Over", "acres": 10, "crop": "Paddy"}).status_code, 400)
        self.assertEqual(self.client.post(f"/api/farms/{fid}/plots", headers=f, json={"name": "Plot Z", "acres": 3, "crop": "Paddy"}).status_code, 200)

    def test_03_sensors_irrigation_monitoring_and_ingest(self):
        f = self.login("FARM001", "Farm@123")
        s1 = self.client.get("/api/sensors/1", headers=f).json()
        self.assertTrue(s1["demo"])
        self.assertEqual(len(s1["data"]), 24)

        # Pump + Emergency stop
        self.assertEqual(self.client.post("/api/irrigation/1", headers=f, json={"pump": True}).json()["pump"], 1)
        self.assertEqual(self.client.post("/api/irrigation/1", headers=f, json={"emergency_stop": True}).json()["pump"], 0)

        # Monitoring, weather, harvest
        self.assertTrue(self.client.get("/api/monitor/1", headers=f).json()["demo"])
        self.assertTrue(self.client.get("/api/weather/1", headers=f).json()["demo"])
        self.assertGreater(self.client.get("/api/harvest/1", headers=f).json()["total_estimated_kg"], 0)

        # ESP32 ingest
        reading = {"farm_id": 1, "moisture": 21.0, "soil_temp": 25.0, "air_temp": 30.0, "humidity": 62.0, "water_level": 48.0, "ph": 6.7}
        self.assertEqual(self.client.post("/api/ingest", json=reading).status_code, 401)
        self.assertEqual(self.client.post("/api/ingest", json=reading, headers={"X-Device-Key": "dev-device-key"}).status_code, 200)
        self.assertEqual(self.client.get("/api/sensors/1", headers=f).json()["source"], "device")

    def test_04_ai_photo_diagnosis_expert_verification_and_chatbot(self):
        f = self.login("FARM001", "Farm@123")
        exp = self.login("EXP001", "Expert@123")

        buf = io.BytesIO()
        Image.new("RGB", (64, 64), color=(190, 175, 45)).save(buf, format="PNG")
        buf.seek(0)
        adv = self.client.post(
            "/api/advisory",
            headers=f,
            data={"crop": "Paddy", "soil": "Alluvial Clay", "season": "Rabi", "question": "Yellowing leaves", "farm_id": "1", "escalate_to_expert": "true"},
            files={"file": ("leaf.png", buf, "image/png")},
        )
        self.assertEqual(adv.status_code, 200, adv.text)
        aid = adv.json()["id"]
        self.assertEqual(adv.json()["status"], "pending_expert")

        ver = self.client.patch(
            f"/api/advisories/{aid}/verify",
            headers=exp,
            json={"expert_notes": "Checked image chlorosis", "verified_prescription": "Apply 0.5% Zinc Sulphate foliar spray"},
        )
        self.assertEqual(ver.status_code, 200, ver.text)

        chat_te = self.client.post("/api/chat", headers=f, json={"message": "నీటిపారుదల సలహా", "lang": "te"})
        self.assertEqual(chat_te.status_code, 200)
        self.assertIn("నీటిపారుదల", chat_te.json()["reply"])

    def test_05_drone_worker_equipment_market_and_admin_flows(self):
        f = self.login("FARM001", "Farm@123")
        d = self.login("DRONE001", "Drone@123")
        eq = self.login("EQ001", "Equip@123")
        adm = self.login("ADMIN001", "Admin@123")

        # Drone compliance gate
        body = {"kind": "drone", "provider_id": 6, "farm_id": 1, "service": "spraying", "date": "2099-01-01", "qty": 4}
        self.assertEqual(self.client.post("/api/bookings", headers=f, json=body).status_code, 400)
        bk = self.client.post("/api/bookings", headers=f, json={**body, "compliance": True})
        self.assertEqual(bk.status_code, 200, bk.text)
        bid = bk.json()["id"]

        self.assertEqual(self.client.patch(f"/api/bookings/{bid}", headers=d, json={"status": "accepted"}).status_code, 200)
        self.assertEqual(self.client.patch(f"/api/bookings/{bid}", headers=d, json={"status": "completed", "report": "Sprayed 4 acres safely"}).status_code, 200)
        self.assertIn("Sprayed 4 acres", self.client.get("/api/report.csv", headers=f).text)

        # Equipment add & update
        eq_add = self.client.post("/api/equipment", headers=eq, json={"name": "Solar Pump 3HP", "type": "Pump", "location": "Undi", "hourly_rate": 150})
        self.assertEqual(eq_add.status_code, 200)

        # Market inquiry
        inq = self.client.post("/api/market/1/inquiries", headers=f, json={"buyer_name": "Delta Traders", "buyer_contact": "9999999999", "offer_price_per_kg": 24.0, "qty_kg": 2000})
        self.assertEqual(inq.status_code, 200)

        # Admin stats & SPA serving
        self.assertEqual(self.client.get("/api/admin/stats", headers=adm).status_code, 200)
        root_html = self.client.get("/")
        self.assertEqual(root_html.status_code, 200)
        self.assertIn("/assets/index.js", root_html.text)

    def test_06_yolov8_vision_detect_endpoint(self):
        f = self.login("FARM001", "Farm@123")
        buf = io.BytesIO()
        Image.new("RGB", (320, 240), color=(40, 120, 60)).save(buf, format="JPEG")
        buf.seek(0)
        res = self.client.post(
            "/api/vision/detect",
            headers=f,
            data={"session_key": "test_cam", "conf": "0.35"},
            files={"file": ("frame.jpg", buf, "image/jpeg")},
        )
        self.assertEqual(res.status_code, 200, res.text)
        body = res.json()
        self.assertEqual(body["model"], "YOLOv8n-ONNX")
        self.assertIn("detections", body)
        self.assertIn("motion_pct", body)


if __name__ == "__main__":
    unittest.main(verbosity=2)
