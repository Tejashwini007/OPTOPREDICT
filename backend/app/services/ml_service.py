import json
from pathlib import Path
import joblib
import numpy as np
from sklearn.ensemble import RandomForestRegressor, GradientBoostingRegressor
from sklearn.svm import SVR
from sklearn.model_selection import train_test_split, KFold, cross_val_score
from sklearn.metrics import r2_score, mean_squared_error, mean_absolute_error

FEATURES = ["wavelength_nm", "power_mw", "frequency_hz", "pulse_width_ms", "duration_s"]

def preprocess_trace(time_s, signal, epochs, config):
    t = np.asarray(time_s, dtype=float)
    y = np.asarray(signal, dtype=float)
    if len(t) != len(y) or len(y) < 5:
        raise ValueError("Trace must contain at least five aligned time and signal samples.")
    if not np.all(np.isfinite(y)) or not np.all(np.isfinite(t)):
        raise ValueError("Trace contains non-finite values.")
    dt = float(np.median(np.diff(t)))
    if dt <= 0:
        raise ValueError("Trace timestamps must be strictly increasing.")
    out = y.copy()
    if config["baseline_method"] == "percentile":
        baseline = np.percentile(out, config["baseline_percentile"])
    elif config["baseline_method"] == "sliding_window":
        win = max(1, int(config["baseline_window_s"] / dt))
        baseline = np.array([np.median(out[max(0, i-win//2):min(len(out), i+win//2+1)]) for i in range(len(out))])
    else:
        first = epochs[0]["start_s"] if epochs else t[0] + config["pre_stimulus_s"]
        mask = (t >= first-config["pre_stimulus_s"]) & (t < first)
        if not np.any(mask):
            raise ValueError("No pre-stimulation samples available for baseline calculation.")
        baseline = float(np.mean(out[mask]))
    denom = np.asarray(baseline)
    denom = np.where(np.abs(denom) < 1e-12, np.nan, denom)
    dff = (out - denom) / denom
    if not np.all(np.isfinite(dff)):
        raise ValueError("Baseline is zero or invalid; ΔF/F cannot be computed safely.")
    if config["detrend"]:
        from scipy.signal import detrend
        dff = detrend(dff)
    win = int(config["smoothing_window_frames"])
    if win > 1:
        dff = np.convolve(dff, np.ones(win)/win, mode="same")
    if config["normalization"] == "zscore":
        sd = float(np.std(dff))
        if sd == 0: raise ValueError("Cannot z-score a constant trace.")
        dff = (dff - np.mean(dff)) / sd
    elif config["normalization"] == "minmax":
        span = float(np.ptp(dff))
        if span == 0: raise ValueError("Cannot min-max normalize a constant trace.")
        dff = (dff - np.min(dff)) / span
    return dff

def train_model(rows, algorithm, params, test_size, seed, cv_folds, artifact_path):
    if len(rows) < max(10, cv_folds + 2):
        raise ValueError(f"At least {max(10, cv_folds + 2)} valid stimulation trials are required; found {len(rows)}.")
    X = np.asarray([[r[k] for k in FEATURES] for r in rows], dtype=float)
    y = np.asarray([r["target_dff"] for r in rows], dtype=float)
    if not np.all(np.isfinite(X)) or not np.all(np.isfinite(y)):
        raise ValueError("Training data contains non-finite values.")
    if algorithm == "random_forest":
        model = RandomForestRegressor(random_state=seed, **params)
    elif algorithm == "svr":
        model = SVR(**params)
    elif algorithm == "gradient_boosting":
        model = GradientBoostingRegressor(random_state=seed, **params)
    else:
        raise ValueError("Unsupported algorithm.")
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=test_size, random_state=seed)
    if len(y_train) < cv_folds:
        raise ValueError("Training split is too small for the requested CV folds.")
    cv = KFold(n_splits=cv_folds, shuffle=True, random_state=seed)
    cv_scores = cross_val_score(model, X_train, y_train, cv=cv, scoring="r2")
    model.fit(X_train, y_train)
    pred = model.predict(X_test)
    metrics = {
        "r2": float(r2_score(y_test, pred)),
        "rmse": float(np.sqrt(mean_squared_error(y_test, pred))),
        "mae": float(mean_absolute_error(y_test, pred)),
        "cv_r2_mean": float(np.mean(cv_scores)),
        "cv_r2_std": float(np.std(cv_scores)),
    }
    joblib.dump(model, artifact_path)
    importances = None
    if hasattr(model, "feature_importances_"):
        importances = [{"feature": f, "importance": float(v)} for f, v in zip(FEATURES, model.feature_importances_)]
    return metrics, y_test.tolist(), pred.tolist(), importances
