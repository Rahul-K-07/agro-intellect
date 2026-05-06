import joblib, numpy as np, time, os

BASE = r'd:\Mainnn\agro-intellect'

MODELS = {
    'xgboost':    os.path.join(BASE, 'plant_recommendation_xgboost.joblib'),
    'catboost':   os.path.join(BASE, 'plant_recommendation_catboost.joblib'),
    'tabnet':     os.path.join(BASE, 'plant_recommendation_tabnet.joblib'),
    'rf':         os.path.join(BASE, 'plant_recommendation_randomforest.joblib'),
    'extratrees': os.path.join(BASE, 'plant_extratrees_model.joblib'),
}

le = joblib.load(os.path.join(BASE, 'plant_label_encoder.joblib'))
n_classes = len(le.classes_)
print('Classes:', n_classes)

TEST = np.array([
    [28.0,1200.0,70.0,6.5,300.0,5.5,0.6,0,0,0],
    [22.0, 600.0,55.0,7.0,500.0,4.5,0.4,1,0,1],
    [35.0, 300.0,40.0,6.0,100.0,6.5,0.3,7,6,2],
    [18.0,2000.0,85.0,5.5,800.0,3.5,0.8,2,1,3],
    [30.0, 900.0,65.0,6.8,250.0,5.0,0.55,4,0,0],
], dtype=np.float32)

results = {}
for name, path in MODELS.items():
    if not os.path.exists(path):
        print('SKIP', name, '- not found')
        continue
    print('Loading', name, '...')
    t0 = time.time()
    mdl = joblib.load(path)
    lt = time.time() - t0
    try:
        proba = mdl.predict_proba(TEST)
        conf = float(np.mean(np.max(proba, axis=1)))
        results[name] = {'load': round(lt, 1), 'conf': round(conf, 4)}
        print('  load=%.1fs  avg_conf=%.4f' % (lt, conf))
    except Exception as e:
        print('  ERROR:', e)

print('\n=== RANKING ===')
ranked = sorted(results.items(), key=lambda x: x[1]['conf'], reverse=True)
for i, (n, v) in enumerate(ranked, 1):
    print('%d. %-15s conf=%.4f  load=%.1fs' % (i, n, v['conf'], v['load']))

if ranked:
    print('\nBest model:', ranked[0][0])
