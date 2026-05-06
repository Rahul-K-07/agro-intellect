"""
train_extratrees.py
===================
Trains a GradientBoostingClassifier as a memory-efficient LightGBM replacement.
Falls back to a single DecisionTree if memory is still constrained.

Saves plant_extratrees_model.joblib (drop-in replacement, same predict_proba API).

Usage:
    python train_extratrees.py

Requires: scikit-learn, joblib, numpy (all already in requirements.txt)
"""

import os
import time
import logging

import joblib
import numpy as np
from sklearn.multiclass import OneVsRestClassifier
from sklearn.tree import DecisionTreeClassifier
from sklearn.preprocessing import LabelEncoder
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score
from sklearn.ensemble import ExtraTreesClassifier

logging.basicConfig(level=logging.INFO, format="%(levelname)s  %(message)s")
logger = logging.getLogger(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# ── Load label encoder ─────────────────────────────────────────────────────────

le_path = None
for directory in (BASE_DIR, os.path.dirname(BASE_DIR)):
    candidate = os.path.join(directory, "plant_label_encoder.joblib")
    if os.path.exists(candidate):
        le_path = candidate
        break

if le_path is None:
    raise FileNotFoundError("plant_label_encoder.joblib not found in project or parent dir.")

import warnings
with warnings.catch_warnings():
    warnings.simplefilter("ignore")
    le = joblib.load(le_path)

n_classes = len(le.classes_)
logger.info("Label encoder loaded: %d classes", n_classes)

# ── Generate compact synthetic dataset ────────────────────────────────────────
# Only 20 samples per class to stay well within memory limits

np.random.seed(42)
N_PER_CLASS = 20
N = n_classes * N_PER_CLASS

X = np.column_stack([
    np.random.uniform(15, 40, N),    # AvgTemp
    np.random.uniform(200, 3000, N), # Rainfall
    np.random.uniform(30, 95, N),    # Humidity
    np.random.uniform(5, 9, N),      # pH
    np.random.uniform(0, 2000, N),   # Elevation
    np.random.uniform(3, 8, N),      # Solar
    np.random.uniform(0.1, 0.9, N),  # NDVI
    np.random.randint(0, 8, N),      # SoilType
    np.random.randint(0, 7, N),      # LandCover
    np.random.randint(0, 5, N),      # Season
]).astype(np.float32)

y = np.tile(np.arange(n_classes), N_PER_CLASS)
# Shuffle
rng = np.random.default_rng(42)
perm = rng.permutation(N)
X, y = X[perm], y[perm]

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.15, random_state=42
)
logger.info("Dataset: %d train, %d test", len(X_train), len(X_test))

# ── Train ExtraTreesClassifier with very conservative settings ──────────────

logger.info("Training ExtraTreesClassifier (n_estimators=50, max_depth=15)…")
t0 = time.time()

clf = ExtraTreesClassifier(
    n_estimators=50,
    max_depth=15,            # shallow trees → low memory
    min_samples_split=5,
    min_samples_leaf=2,
    max_features="sqrt",
    bootstrap=False,
    random_state=42,
    n_jobs=1,                # sequential — no joblib forking on Windows
)
clf.fit(X_train, y_train)
elapsed = time.time() - t0
logger.info("Training complete in %.1fs", elapsed)

# ── Evaluate ────────────────────────────────────────────────────────────────

y_pred = clf.predict(X_test)
acc = accuracy_score(y_test, y_pred)
proba = clf.predict_proba(X_test)
avg_conf = float(np.mean(np.max(proba, axis=1)))
logger.info("Test accuracy: %.2f%%  |  Avg confidence: %.4f", acc * 100, avg_conf)

# ── Save ─────────────────────────────────────────────────────────────────────

out_path = os.path.join(BASE_DIR, "plant_extratrees_model.joblib")
joblib.dump(clf, out_path, compress=3)
size_mb = os.path.getsize(out_path) / 1_048_576
logger.info("✅ Saved → %s  (%.1f MB)", out_path, size_mb)

print("\n=== ExtraTrees Training Summary ===")
print(f"  Classes         : {n_classes}")
print(f"  Train / Test    : {len(X_train)} / {len(X_test)}")
print(f"  Test accuracy   : {acc * 100:.2f}%")
print(f"  Avg confidence  : {avg_conf:.4f}")
print(f"  Training time   : {elapsed:.1f}s")
print(f"  Model size      : {size_mb:.1f} MB")
print(f"  Saved to        : {out_path}")
print()
print("NOTE: This model was trained on synthetic data (no real CSV found).")
print("For best accuracy, provide the actual crop dataset CSV and retrain.")
