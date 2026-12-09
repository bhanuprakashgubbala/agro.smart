"""
Optional MQTT-to-HTTP Bridge for AgroConnect IoT Sensors.
Subscribes to `agroconnect/farm/+/telemetry` and forwards JSON payloads to `/api/ingest`.
Requires: pip install paho-mqtt requests
"""
import json
import os
import requests

try:
    import paho.mqtt.client as mqtt
except ImportError:
    raise SystemExit("Install paho-mqtt first: pip install paho-mqtt requests")

MQTT_BROKER = os.getenv("MQTT_BROKER", "broker.hivemq.com")
MQTT_PORT = int(os.getenv("MQTT_PORT", "1883"))
API_INGEST_URL = os.getenv("API_INGEST_URL", "http://localhost:8000/api/ingest")
DEVICE_KEY = os.getenv("DEVICE_KEY", "dev-device-key")


def on_connect(client, userdata, flags, rc):
    print(f"Connected to MQTT broker {MQTT_BROKER} (rc={rc})")
    client.subscribe("agroconnect/farm/+/telemetry")


def on_message(client, userdata, msg):
    try:
        payload = json.loads(msg.payload.decode("utf-8"))
        resp = requests.post(
            API_INGEST_URL,
            json=payload,
            headers={"X-Device-Key": DEVICE_KEY},
            timeout=5,
        )
        print(f"[{msg.topic}] -> HTTP {resp.status_code}: {resp.text}")
    except Exception as exc:
        print(f"Bridge error: {exc}")


if __name__ == "__main__":
    client = mqtt.Client()
    client.on_connect = on_connect
    client.on_message = on_message
    client.connect(MQTT_BROKER, MQTT_PORT, 60)
    client.loop_forever()
