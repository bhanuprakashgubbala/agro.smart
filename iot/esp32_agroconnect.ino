/*
 * AGROCONNECT - ESP32 Smart Agriculture Telemetry & Pump Node
 * Sensors: Capacitive Soil Moisture, DHT22 (Air Temp & Humidity), DS18B20 (Soil Temp),
 *          Ultrasonic Water Level, Rain Sensor, Analog pH Probe + Relay Pump Control
 * Protocol: Publishes JSON telemetry to MQTT topic `agroconnect/farm/<FARM_ID>/telemetry`
 *           or directly HTTP POSTs to `<SERVER_URL>/api/ingest` with X-Device-Key header.
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <PubSubClient.h>

const char* WIFI_SSID = "YOUR_FARM_WIFI";
const char* WIFI_PASS = "YOUR_WIFI_PASSWORD";
const char* MQTT_BROKER = "broker.hivemq.com";
const char* API_URL = "http://YOUR_SERVER_IP:8000/api/ingest";
const char* DEVICE_KEY = "dev-device-key";
const int FARM_ID = 1;

#define SOIL_MOISTURE_PIN 34
#define WATER_LEVEL_PIN   35
#define PH_SENSOR_PIN     32
#define RAIN_SENSOR_PIN   33
#define PUMP_RELAY_PIN    26

WiFiClient espClient;
PubSubClient mqtt(espClient);

void setup() {
  Serial.begin(115200);
  pinMode(PUMP_RELAY_PIN, OUTPUT);
  digitalWrite(PUMP_RELAY_PIN, LOW);

  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nWiFi connected.");
  mqtt.setServer(MQTT_BROKER, 1883);
}

void loop() {
  int rawMoisture = analogRead(SOIL_MOISTURE_PIN);
  float moisturePct = map(constrain(rawMoisture, 1200, 3400), 3400, 1200, 0, 100);
  float waterLevelPct = map(constrain(analogRead(WATER_LEVEL_PIN), 0, 4095), 0, 4095, 0, 100);
  float ph = 6.5 + ((analogRead(PH_SENSOR_PIN) - 2048) / 2048.0);
  float rainMm = analogRead(RAIN_SENSOR_PIN) < 2000 ? 2.4 : 0.0;

  // Replace with DHT22 & DS18B20 library reads in deployment
  float soilTemp = 26.2;
  float airTemp = 30.8;
  float humidity = 64.5;

  String payload = String("{\"farm_id\":") + FARM_ID +
                   ",\"moisture\":" + String(moisturePct, 1) +
                   ",\"soil_temp\":" + String(soilTemp, 1) +
                   ",\"air_temp\":" + String(airTemp, 1) +
                   ",\"humidity\":" + String(humidity, 1) +
                   ",\"water_level\":" + String(waterLevelPct, 1) +
                   ",\"rain\":" + String(rainMm, 1) +
                   ",\"ph\":" + String(ph, 2) + "}";

  // 1. Direct HTTP Ingest to AgroConnect Backend
  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(API_URL);
    http.addHeader("Content-Type", "application/json");
    http.addHeader("X-Device-Key", DEVICE_KEY);
    int code = http.POST(payload);
    Serial.printf("HTTP Ingest status: %d\n", code);
    http.end();
  }

  // 2. MQTT Telemetry Publish (optional bridge)
  if (mqtt.connect("AgroConnect-ESP32-Farm1")) {
    mqtt.publish("agroconnect/farm/1/telemetry", payload.c_str());
  }

  delay(30000); // Send every 30s
}
