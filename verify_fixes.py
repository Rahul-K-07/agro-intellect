"""Quick verification script for all 3 fixes."""
import requests, sys

BASE = "http://localhost:8000"
PASS = "\033[92mPASS\033[0m"
FAIL = "\033[91mFAIL\033[0m"
errors = 0

# ── TEST 1: /chat returns fertilizer_recommendation ─────────────────────
print("=" * 56)
print("TEST 1: /chat  fertilizer intent")
print("=" * 56)
r = requests.post(f"{BASE}/chat",
    json={"message": "What fertilizer should I use for wheat in loamy soil?",
          "full_pipeline": False},
    timeout=10)
d = r.json()
intent = d.get("intent", "")
ferts  = d.get("result", {}).get("recommended_fertilizers", [])
print("  intent     :", intent)
print("  crop       :", d.get("params", {}).get("crop", ""))
print("  fertilizers:", ferts)
if intent == "fertilizer_recommendation" and len(ferts) > 0:
    print("  ->", PASS)
else:
    print("  ->", FAIL, "wrong intent or no fertilizers")
    errors += 1

# ── TEST 2: /chat returns find_fertilizer_deals ──────────────────────────
print()
print("=" * 56)
print("TEST 2: /chat  deal-finder intent")
print("=" * 56)
r = requests.post(f"{BASE}/chat",
    json={"message": "Find cheapest Urea near Delhi",
          "full_pipeline": False},
    timeout=10)
d = r.json()
intent2 = d.get("intent", "")
print("  intent     :", intent2)
if intent2 == "find_fertilizer_deals":
    print("  ->", PASS)
else:
    print("  ->", FAIL, "expected find_fertilizer_deals")
    errors += 1

# ── TEST 3: /deals returns live data with source + fetched_at ────────────
print()
print("=" * 56)
print("TEST 3: /deals  real-time source + fetched_at + links")
print("=" * 56)
r = requests.post(f"{BASE}/deals",
    json={"fertilizer_list": ["Urea", "DAP"],
          "location": "Delhi", "top_n": 5},
    timeout=45)
d = r.json()
deals = d.get("deals", [])
print(f"  total deals : {len(deals)}")
live_count = 0
for deal in deals:
    src = deal.get("source", "MISSING")
    fat = deal.get("fetched_at", "MISSING")
    lnk = deal.get("link", "")
    if src == "live":
        live_count += 1
    print(f"  [{src:6}] {deal['store']:14} Rs.{deal['price']:>7,.0f}  {fat}  {lnk[:55]}")

if len(deals) == 0:
    print("  ->", FAIL, "no deals returned")
    errors += 1
else:
    has_fetched_at  = all(d.get("fetched_at") for d in deals)
    has_source      = all(d.get("source") for d in deals)
    has_links       = all(d.get("link",  "").startswith("http") for d in deals)
    print(f"  live results  : {live_count}/{len(deals)}")
    print(f"  fetched_at OK : {has_fetched_at}")
    print(f"  source OK     : {has_source}")
    print(f"  links OK      : {has_links}")
    if has_fetched_at and has_source and has_links:
        print("  ->", PASS)
    else:
        print("  ->", FAIL)
        errors += 1

# ── SUMMARY ──────────────────────────────────────────────────────────────
print()
print("=" * 56)
if errors == 0:
    print("ALL TESTS PASSED")
else:
    print(f"{errors} TEST(S) FAILED")
sys.exit(errors)
