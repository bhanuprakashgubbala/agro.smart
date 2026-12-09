"""AI Crop Advisory, Photo Leaf Health Analysis (Pillow CV heuristic + rule-based KB), and Multilingual AgroBot."""
import io
from typing import Optional
from PIL import Image

CROP_KB = {
    "paddy": {
        "varieties": "MTU-1010, BPT-5204 (Samba Mahsuri), Swarna (MTU-7029), RNR-15048",
        "seed_rate": "20-25 kg/acre (transplanted); 35-40 kg/acre (direct seeded)",
        "fertilizer": "NPK 120:60:40 kg/ha. Split Nitrogen in 3 doses (Basal, Active Tillering, Panicle Initiation). Apply Zinc Sulphate @ 20 kg/ha if deficiency observed.",
        "irrigation": "Maintain 2-5 cm standing water during tillering and panicle initiation; drain 10 days before harvest.",
        "pests": "Brown Plant Hopper (BPH), Stem Borer, Leaf Blast, Sheath Blight.",
    },
    "maize": {
        "varieties": "DHM-117, Pioneer P3396, NK-6240",
        "seed_rate": "8 kg/acre at 60 x 20 cm spacing",
        "fertilizer": "NPK 150:75:60 kg/ha. Apply 1/3 N + full P & K as basal, remaining N at knee-high and tasseling.",
        "irrigation": "Critical stages: Knee-high, Tasseling, Silking, and Grain filling. Avoid waterlogging.",
        "pests": "Fall Armyworm (FAW), Stem Borer, Turcicum Leaf Blight.",
    },
    "cotton": {
        "varieties": "BG-II Hybrids suited to coastal Andhra / Telangana",
        "seed_rate": "900g - 1.2 kg/acre at 90 x 60 cm spacing",
        "fertilizer": "NPK 120:60:60 kg/ha in 3 splits; foliar spray of 2% Urea/DAP during boll development.",
        "irrigation": "Light irrigation at flowering and boll formation; avoid excess moisture at boll bursting.",
        "pests": "Pink Bollworm (use pheromone traps @ 5/acre), Whitefly, Thrips, Aphids.",
    },
    "chilli": {
        "varieties": "Teja (S-17), Byadgi, LCA-334, Guntur Sannam",
        "seed_rate": "150-200 g/acre (nursery transplanted on raised beds)",
        "fertilizer": "NPK 150:60:80 kg/ha with drip fertigation and neem cake @ 200 kg/acre.",
        "irrigation": "Drip irrigation every 2-3 days; mulch to retain moisture and suppress weeds.",
        "pests": "Thrips, Mites, Leaf Curl Virus (vector control), Fruit Rot / Die-back.",
    },
    "groundnut": {
        "varieties": "K-6, Dharani (TCGS-1043), TAG-24",
        "seed_rate": "45-50 kg kernels/acre",
        "fertilizer": "NPK 20:40:40 kg/ha + Gypsum @ 200 kg/acre at flowering/pegging stage.",
        "irrigation": "Critical at flowering, pegging, and pod development.",
        "pests": "Leaf Miner, Spodoptera, Tikka Leaf Spot.",
    },
}


def analyze_crop_image(image_bytes: bytes) -> dict:
    """Analyze an uploaded crop/leaf photo using Pillow RGB color channel heuristics.
    Clearly marked as a simulated CV pre-screening model requiring expert verification.
    """
    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        img = img.resize((128, 128))
        pixels = list(img.getdata())
        n = len(pixels)
        green_dom = 0
        yellow_dom = 0
        brown_dark = 0
        white_pale = 0
        for r, g, b in pixels:
            if g > r + 15 and g > b + 12 and g > 65:
                green_dom += 1
            elif r > 140 and g > 130 and b < 110:
                yellow_dom += 1
            elif r > 70 and r > g and g < 110 and b < 85 and (r + g + b) < 340:
                brown_dark += 1
            elif r > 205 and g > 205 and b > 205:
                white_pale += 1

        green_pct = round(green_dom / n * 100, 1)
        yellow_pct = round(yellow_dom / n * 100, 1)
        lesion_pct = round(brown_dark / n * 100, 1)
        pale_pct = round(white_pale / n * 100, 1)

        if lesion_pct >= 14:
            diagnosis = "Suspected Fungal Leaf Spot / Blast Lesions (Necrotic patches detected)"
            confidence = min(0.91, round(0.68 + lesion_pct / 100, 2))
            action = (
                "Isolate affected patch, avoid overhead irrigation, and request Agricultural Expert verification "
                "before applying any targeted fungicide (e.g., Tricyclazole or Azoxystrobin after approval)."
            )
        elif yellow_pct >= 18:
            diagnosis = "Suspected Chlorosis / Nitrogen-Zinc Deficiency or Sap-Sucking Pest Stress"
            confidence = min(0.89, round(0.66 + yellow_pct / 100, 2))
            action = (
                "Check soil pH and leaf undersides for thrips/hoppers. Submit to Agricultural Expert for "
                "soil-test-based foliar nutrient or bio-pesticide confirmation."
            )
        elif pale_pct >= 28:
            diagnosis = "Possible Powdery Mildew / Bleached Foliage or Overexposed Image"
            confidence = 0.64
            action = "Capture a closer photo in diffused daylight and route to Agricultural Expert for verification."
        elif green_pct >= 35:
            diagnosis = "Healthy Vegetative Canopy (Strong chlorophyll signature)"
            confidence = min(0.94, round(0.72 + green_pct / 200, 2))
            action = "Continue scheduled irrigation and preventive pheromone/sticky trap monitoring."
        else:
            diagnosis = "Inconclusive Field Image (Low vegetation contrast)"
            confidence = 0.55
            action = "Upload a clear close-up photo of the affected leaf/stem and submit for Expert review."

        return {
            "diagnosis": diagnosis,
            "confidence": confidence,
            "action": action,
            "metrics": {
                "healthy_green_pct": green_pct,
                "chlorosis_yellow_pct": yellow_pct,
                "necrotic_lesion_pct": lesion_pct,
            },
            "model_note": "Simulated Pillow CV Pre-Screening Demo — Expert verification mandatory before pesticide treatment.",
        }
    except Exception:
        return {
            "diagnosis": "Unable to parse image file; text symptom analysis used",
            "confidence": 0.4,
            "action": "Upload a valid JPG/PNG leaf image or consult an Agricultural Expert.",
            "metrics": {},
            "model_note": "Fallback advisory.",
        }


def generate_advisory(crop: str, soil: str, season: str, question: str, image_bytes: Optional[bytes] = None) -> dict:
    c_key = crop.strip().lower()
    text = f"{crop} {soil} {season} {question}".lower()
    advice = []

    info = CROP_KB.get(c_key)
    if info:
        advice.append(f"Recommended Varieties ({crop.title()}): {info['varieties']}")
        advice.append(f"Seed Rate & Spacing: {info['seed_rate']}")
        advice.append(f"Fertilizer Schedule: {info['fertilizer']}")
        advice.append(f"Irrigation Guidance: {info['irrigation']}")
        advice.append(f"Common Pests & Diseases to Monitor: {info['pests']}")
    else:
        advice.append(
            f"Crop '{crop or 'General'}': Use state agricultural university certified seed, perform soil testing "
            "before basal dose, and consult an Agricultural Expert for region-specific cultivar guidance."
        )

    s_lower = season.strip().lower()
    if "kharif" in s_lower or "monsoon" in s_lower:
        advice.append("Kharif Season Guidance: Ensure field drainage channels are clear before monsoon peaks; suited for Paddy, Maize, Cotton.")
    elif "rabi" in s_lower or "winter" in s_lower:
        advice.append("Rabi Season Guidance: Lower pest pressure; schedule drip/furrow irrigation every 10-14 days; suited for Paddy (Rabi), Maize, Groundnut, Pulses.")
    elif "zaid" in s_lower or "summer" in s_lower:
        advice.append("Summer/Zaid Guidance: High evapotranspiration; mulch soil and irrigate early morning or late evening.")

    soil_l = soil.strip().lower()
    if "clay" in soil_l or "black" in soil_l:
        advice.append("Soil Tip (Clay/Black): High water retention—ideal for Paddy; prevent root rot in Maize/Chilli with raised beds.")
    elif "sandy" in soil_l or "loam" in soil_l:
        advice.append("Soil Tip (Sandy/Loam): Fast drainage—split fertilizers into smaller frequent doses and add FYM/vermicompost.")

    symptom_hits = [w for w in ("yellow", "spot", "pest", "insect", "disease", "wilt", "blast", "curl", "worm", "hopper", "rot") if w in text]
    requires_expert = bool(symptom_hits or image_bytes)
    if symptom_hits:
        advice.append(
            f"Symptom Alert ({', '.join(symptom_hits)}): Avoid blind chemical spraying. Escalate to our Agricultural Expert (EXP001) "
            "for verified IPM & safe pesticide dosage approval."
        )

    cv_result = analyze_crop_image(image_bytes) if image_bytes else None
    if cv_result:
        advice.insert(0, f"Photo Analysis: {cv_result['diagnosis']} (Confidence: {int(cv_result['confidence']*100)}%) — {cv_result['action']}")

    return {
        "advice": advice,
        "cv_analysis": cv_result,
        "requires_expert_verification": requires_expert or True,
        "demo": True,
        "note": "Rule-based & simulated CV demo assistant. Pesticide treatments strictly require Agricultural Expert verification.",
    }


def agrobot_reply(message: str, lang: str = "en", farm_context: str = "") -> str:
    m = message.strip().lower()
    is_te = lang == "te"

    if any(k in m for k in ("moisture", "water", "pump", "irrigat", "తేమ", "నీరు", "నీటి", "పంప్")):
        return (
            "నీటిపారుదల సలహా: వరి పంటకు 2-5 సెం.మీ నీటి మట్టం ఉంచండి. స్మార్ట్ ఇరిగేషన్ పేజీలో ఆటో-రూల్ (థ్రెషోల్డ్ 32%) ఆన్ చేయండి లేదా అత్యవసర స్టాప్ ఉపయోగించండి."
            if is_te else
            f"Irrigation Tip: For Paddy maintain 2–5 cm standing water during tillering; for Maize/Chilli keep soil moisture between 35–55%. You can toggle the pump or set an auto-threshold in Smart Irrigation. {farm_context}"
        )
    if any(k in m for k in ("pest", "yellow", "spot", "disease", "spray", "తెగులు", "పసుపు", "పురుగు")):
        return (
            "తెగులు/వ్యాధి హెచ్చరిక: దయచేసి AI అడ్వైజరీలో ఆకు ఫోటోను అప్‌లోడ్ చేసి వ్యవసాయ నిపుణుడి (EXP001) ధృవీకరణ పొందండి. నిపుణుల అనుమతి లేకుండా పురుగుమందులు పిచికారీ చేయవద్దు."
            if is_te else
            "Pest/Disease Protocol: Please upload a leaf photo in AI Crop Advisory and click 'Submit for Expert Verification'. Safe pesticide treatment requires Agricultural Expert approval before booking a spray drone."
        )
    if any(k in m for k in ("drone", "worker", "book", "labour", "డ్రోన్", "కూలీ")):
        return (
            "బుకింగ్ సహాయం: డ్రోన్ స్ప్రేయింగ్ (₹450/ఎకరం నుండి) లేదా వ్యవసాయ కూలీలను (₹500-600/రోజు) 'Book Services' ద్వారా బుక్ చేసుకోవచ్చు."
            if is_te else
            "Service Booking: You can book DGCA-compliant Drone Operators (from ₹450/acre) or verified Agricultural Workers (from ₹500/day) in the Drone & Worker Booking tabs."
        )
    if any(k in m for k in ("weather", "rain", "forecast", "వాతావరణం", "వర్షం")):
        return (
            "వాతావరణ సూచన: భీమవరం ప్రాంతంలో తేలికపాటి వర్ష సూచన ఉంది. స్ప్రేయింగ్ డ్రోన్ బుక్ చేసే ముందు గాలి వేగం తనిఖీ చేయండి."
            if is_te else
            "Weather Advisory: Coastal Andhra (Bhimavaram) shows warm humid conditions with light evening shower chance. Avoid drone spraying if wind exceeds 15 km/h or rain is imminent."
        )
    if any(k in m for k in ("price", "market", "sell", "harvest", "ధర", "మార్కెట్", "పంట")):
        return (
            "మార్కెట్ & దిగుబడి: మీ పంటను నేరుగా కొనుగోలుదారులకు అమ్మడానికి Crop Marketplace లో లిస్ట్ చేయండి మరియు Expenses & Harvest లో నికర లాభం చూడండి."
            if is_te else
            "Market & Harvest: Check estimated yield and ROI in Expenses & Harvest, and list your produce directly in the Crop Marketplace to receive buyer offers."
        )
    return (
        "నమస్కారం! నేను AgroBot. మీరు పంటలు, నేల తేమ, డ్రోన్ బుకింగ్, కూలీలు, తెగుళ్లు లేదా మార్కెట్ ధరల గురించి అడగవచ్చు."
        if is_te else
        "Hello! I am AgroBot, your remote farm assistant. Ask me about Paddy/Maize/Chilli care, soil moisture & irrigation, pest verification, drone/worker booking, weather, or harvest market prices."
    )
