"""
live_test.py – Live endpoint smoke tests against the running FastAPI server.
Run: python live_test.py
"""
import json, urllib.request, urllib.error, sys

BASE = "http://localhost:8000"
PASS = "\033[92m[PASS]\033[0m"
FAIL = "\033[91m[FAIL]\033[0m"
results = []

def post(path, body=None):
    data = json.dumps(body).encode() if body else None
    headers = {"Content-Type": "application/json"}
    req = urllib.request.Request(f"{BASE}{path}", data=data, headers=headers, method="POST" if body is not None else "GET")
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read())
    except Exception as e:
        return 0, {"error": str(e)}

def get(path):
    req = urllib.request.Request(f"{BASE}{path}")
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            return r.status, json.loads(r.read())
    except Exception as e:
        return 0, {"error": str(e)}

# ── TEST 1: /health ──────────────────────────────────────────────────────────
print("\n" + "="*60)
print("TEST 1  GET /health")
print("="*60)
code, body = get("/health")
ok = code == 200 and body.get("status") == "ok"
print(f"  Status : {code}")
print(f"  Body   : {json.dumps(body, indent=4)}")
tag = PASS if ok else FAIL
print(f"\n  {tag}  /health")
results.append(("GET /health", ok))

# ── TEST 2: /fertilizer ───────────────────────────────────────────────────────
print("\n" + "="*60)
print("TEST 2  POST /fertilizer")
print("="*60)
code, body = post("/fertilizer", {
    "crop": "Wheat",
    "soil_data": {"soil_type":"Loamy","nitrogen":20,"potassium":10,
                  "phosphorous":15,"humidity":60,"temperature":28,"moisture":40}
})
ok = code == 200 and "recommended_fertilizers" in body and len(body["recommended_fertilizers"]) > 0
print(f"  Status      : {code}")
print(f"  Crop        : {body.get('crop')}")
print(f"  Fertilizers : {body.get('recommended_fertilizers')}")
tag = PASS if ok else FAIL
print(f"\n  {tag}  POST /fertilizer")
results.append(("POST /fertilizer", ok))

# ── TEST 3: /deals ────────────────────────────────────────────────────────────
print("\n" + "="*60)
print("TEST 3  POST /deals")
print("="*60)
code, body = post("/deals", {
    "fertilizer_list": ["Urea", "DAP"],
    "location": "Delhi",
    "top_n": 5
})
deals = body.get("deals", [])
ok = code == 200 and len(deals) > 0
print(f"  Status      : {code}")
print(f"  Deals found : {len(deals)}")
for i, d in enumerate(deals, 1):
    print(f"    {i}. [{d['store']}] {d['product']} - Rs.{d['price']}  rating:{d['rating']}  score:{d['score']}")
tag = PASS if ok else FAIL
print(f"\n  {tag}  POST /deals")
results.append(("POST /deals", ok))

# ── TEST 4: /chat ─────────────────────────────────────────────────────────────
print("\n" + "="*60)
print("TEST 4  POST /chat")
print("="*60)
code, body = post("/chat", {
    "message": "What fertilizer should I use for wheat in loamy soil?",
    "full_pipeline": False
})
intent = body.get("intent","")
result_block = body.get("result", {})
ferts = result_block.get("recommended_fertilizers", [])
ok = code == 200 and "fertilizer" in intent
print(f"  Status      : {code}")
print(f"  Intent      : {intent}")
print(f"  Params      : {json.dumps(body.get('params',{}), indent=4)}")
print(f"  Fertilizers : {ferts}")
tag = PASS if ok else FAIL
print(f"\n  {tag}  POST /chat")
results.append(("POST /chat", ok))

# ── TEST 5: /chat (deal finder) ───────────────────────────────────────────────
print("\n" + "="*60)
print("TEST 4b POST /chat  (deal intent)")
print("="*60)
code, body = post("/chat", {
    "message": "Find cheapest Urea near Delhi",
    "full_pipeline": False
})
intent = body.get("intent","")
deal_count = len(body.get("result",{}).get("deals",[]))
ok = code == 200 and "deal" in intent
print(f"  Status      : {code}")
print(f"  Intent      : {intent}")
print(f"  Deals found : {deal_count}")
tag = PASS if ok else FAIL
print(f"\n  {tag}  POST /chat (deal intent)")
results.append(("POST /chat (deals)", ok))

# ── TEST 6: /pipeline ─────────────────────────────────────────────────────────
print("\n" + "="*60)
print("TEST 5  POST /pipeline  (full crop→fertilizer→deals)")
print("="*60)
code, body = post("/pipeline", {
    "soil_data": {
        "soil_type":"Loamy","season":"Kharif","temperature":28,"humidity":70,
        "rainfall":1200,"ndvi":0.6,"nitrogen":20,"potassium":10,
        "phosphorous":15,"moisture":40,"land_cover":"Agriculture",
        "elevation":300,"solar_radiation":5.5
    },
    "location":"Delhi"
})
crop  = body.get("recommended_crop")
ferts = body.get("recommended_fertilizers",[])
deals = body.get("best_deals",[])
ok = code == 200 and len(ferts) > 0 and len(deals) > 0
print(f"  Status              : {code}")
print(f"  Recommended crop    : {crop}")
print(f"  Recommended ferts   : {ferts}")
print(f"  Deals found         : {len(deals)}")
for i, d in enumerate(deals[:3], 1):
    print(f"    {i}. [{d['store']}] {d['product']} - Rs.{d['price']}")
tag = PASS if ok else FAIL
print(f"\n  {tag}  POST /pipeline")
results.append(("POST /pipeline", ok))

# ── TEST 7: Existing /predict (must still work) ───────────────────────────────
print("\n" + "="*60)
print("TEST 6  POST /predict  (existing endpoint, must be unbroken)")
print("="*60)
code, body = post("/predict", {
    "soil_type":"Loamy","land_cover":"Agriculture","season":"Kharif",
    "temperature":28,"humidity":70,"rainfall":1200,"ndvi":0.6
})
preds = body.get("predictions",[])
ok = code == 200 and len(preds) > 0
print(f"  Status         : {code}")
print(f"  Predictions    : {len(preds)} crops")
if preds:
    top = preds[0]
    print(f"  Top crop       : {top.get('commonName')} ({top.get('scientificName')})")
    print(f"  Probability    : {top.get('probability')}")
    print(f"  Confidence     : {top.get('confidence')}")
tag = PASS if ok else FAIL
print(f"\n  {tag}  POST /predict")
results.append(("POST /predict", ok))

# ── TEST 8: /predict/ensemble ─────────────────────────────────────────────────
print("\n" + "="*60)
print("TEST 8  POST /predict/ensemble  (5-model ensemble)")
print("="*60)
code, body = post("/predict/ensemble", {
    "soil_type":     "Loamy",
    "land_cover":    "Agriculture",
    "season":        "Kharif",
    "temperature":   28,
    "humidity":      70,
    "rainfall":      1200,
    "ndvi":          0.6,
    "elevation":     300,
    "solar_radiation": 5.5,
    "ph":            6.5,
})
preds   = body.get("predictions", [])
src     = body.get("source", "")
ok = (
    code == 200
    and len(preds) >= 10
    and src == "ensemble"
    and all(k in preds[0] for k in ["scientificName", "commonName", "probability", "rank", "confidence"])
)
print(f"  Status         : {code}")
print(f"  Source         : {src}")
print(f"  Predictions    : {len(preds)} crops")
if preds:
    top = preds[0]
    print(f"  Top crop       : {top.get('commonName')} ({top.get('scientificName')})")
    print(f"  Probability    : {top.get('probability')}")
    print(f"  Confidence     : {top.get('confidence')}")
    print(f"\n  Top 10 Recommendations:")
    for p in preds:
        print(f"    {p['rank']:2d}. {p['scientificName']!s:<40} "
              f"{p['commonName']!s:<30} — {p['probability']:.4f} [{p['confidence']}]")
tag = PASS if ok else FAIL
print(f"\n  {tag}  POST /predict/ensemble")
results.append(("POST /predict/ensemble", ok))

# ── Summary ───────────────────────────────────────────────────────────────────
print("\n" + "="*60)
print("SUMMARY")
print("="*60)
all_passed = True
for name, passed in results:
    tag = PASS if passed else FAIL
    print(f"  {tag}  {name}")
    if not passed:
        all_passed = False

print()
if all_passed:
    print("  All tests PASSED. Server is fully operational.")
else:
    print("  Some tests FAILED. Check output above.")
    sys.exit(1)
