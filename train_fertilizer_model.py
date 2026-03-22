"""
train_fertilizer_model.py
=========================
Train a RandomForest classifier on the Fertilizer Prediction dataset.

Usage:
    python train_fertilizer_model.py

Outputs (saved to models/):
    fertilizer_model.joblib         – trained RandomForestClassifier
    fertilizer_soil_encoder.joblib  – LabelEncoder for Soil Type
    fertilizer_crop_encoder.joblib  – LabelEncoder for Crop Type
    fertilizer_label_encoder.joblib – LabelEncoder for target fertilizer names
"""

import os
import pandas as pd
import numpy as np
import joblib
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder
from sklearn.metrics import accuracy_score, classification_report

# ─── Paths ────────────────────────────────────────────────────────────────────
DATASET_PATH = r"D:\Mainnn\Fertilizer Prediction.csv"
MODELS_DIR   = os.path.join(os.path.dirname(__file__), "models")

os.makedirs(MODELS_DIR, exist_ok=True)

# ─── Load Dataset ─────────────────────────────────────────────────────────────
print("📦 Loading dataset ...")
df = pd.read_csv(DATASET_PATH)

# Normalise column names – strip whitespace, title-case
df.columns = [c.strip() for c in df.columns]
print(f"   Rows: {len(df):,}   Columns: {list(df.columns)}")

# Expected columns (after strip):
#   Temparature, Humidity, Moisture, Soil Type, Crop Type,
#   Nitrogen, Potassium, Phosphorous, Fertilizer Name

# ─── Encode Categorical Features ──────────────────────────────────────────────
print("🔧 Encoding categorical columns ...")

soil_enc  = LabelEncoder()
crop_enc  = LabelEncoder()
label_enc = LabelEncoder()

df["Soil Type Enc"] = soil_enc.fit_transform(df["Soil Type"].str.strip())
df["Crop Type Enc"] = crop_enc.fit_transform(df["Crop Type"].str.strip())
df["Target"]        = label_enc.fit_transform(df["Fertilizer Name"].str.strip())

print(f"   Soil types  : {list(soil_enc.classes_)}")
print(f"   Crop types  : {list(crop_enc.classes_)}")
print(f"   Fertilizers : {list(label_enc.classes_)}")

# ─── Feature Matrix ───────────────────────────────────────────────────────────
FEATURE_COLS = [
    "Temparature",   # note: dataset spells it this way
    "Humidity",
    "Moisture",
    "Soil Type Enc",
    "Crop Type Enc",
    "Nitrogen",
    "Potassium",
    "Phosphorous",
]

X = df[FEATURE_COLS].values.astype(np.float32)
y = df["Target"].values

# ─── Train / Test Split ───────────────────────────────────────────────────────
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.20, random_state=42, stratify=y
)
print(f"\n📊 Train: {len(X_train):,}   Test: {len(X_test):,}")

# ─── Train RandomForest ───────────────────────────────────────────────────────
print("\n🌲 Training RandomForestClassifier ...")
clf = RandomForestClassifier(
    n_estimators=100,
    max_depth=None,
    min_samples_split=5,
    random_state=42,
    n_jobs=-1,
)
clf.fit(X_train, y_train)

# ─── Evaluate ─────────────────────────────────────────────────────────────────
y_pred = clf.predict(X_test)
acc = accuracy_score(y_test, y_pred)
print(f"\n✅ Test Accuracy: {acc:.4f} ({acc*100:.2f}%)")
print("\nClassification Report:")
print(classification_report(y_test, y_pred, target_names=label_enc.classes_))

# ─── Save Models ──────────────────────────────────────────────────────────────
print("\n💾 Saving models ...")
joblib.dump(clf,       os.path.join(MODELS_DIR, "fertilizer_model.joblib"))
joblib.dump(soil_enc,  os.path.join(MODELS_DIR, "fertilizer_soil_encoder.joblib"))
joblib.dump(crop_enc,  os.path.join(MODELS_DIR, "fertilizer_crop_encoder.joblib"))
joblib.dump(label_enc, os.path.join(MODELS_DIR, "fertilizer_label_encoder.joblib"))

print("   ✔ models/fertilizer_model.joblib")
print("   ✔ models/fertilizer_soil_encoder.joblib")
print("   ✔ models/fertilizer_crop_encoder.joblib")
print("   ✔ models/fertilizer_label_encoder.joblib")
print("\n🎉 Training complete!")
