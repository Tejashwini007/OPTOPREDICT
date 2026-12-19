from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4
import json, shutil
import numpy as np
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from app.config import APP_NAME, APP_VERSION, CORS_ORIGINS, DATA_DIR, ARTIFACT_DIR, REPORT_DIR, MAX_UPLOAD_MB
from app.db import init_db, connection, fetch_one, fetch_all, execute, now_iso
from app.schemas import *
from app.services.nwb_service import inspect_nwb, extract_trace
from app.services.ml_service import preprocess_trace, train_model, FEATURES
from app.services.report_service import create_report

app = FastAPI(title=APP_NAME, version=APP_VERSION, description="OptoPredict scientific ML backend")
app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS, allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

@app.on_event("startup")
def startup():
    init_db()

def dataset_dict(row):
    return {**json.loads(row["metadata"]), "id": row["id"], "name": row["name"], "size_bytes": Path(row["path"]).stat().st_size if Path(row["path"]).exists() else None, "uploaded_at": row["uploaded_at"]}

def get_dataset(dataset_id):
    row = fetch_one("SELECT * FROM datasets WHERE id=?", (dataset_id,))
    if not row: raise HTTPException(404, "Dataset not found")
    return row

@app.get("/health", response_model=HealthStatus)
def health():
    return {"status": "ok", "version": APP_VERSION}

@app.get("/datasets", response_model=list[DatasetSummary])
def list_datasets():
    return [dataset_dict(r) for r in fetch_all("SELECT * FROM datasets ORDER BY uploaded_at DESC")]

@app.post("/datasets", response_model=DatasetSummary)
async def upload_dataset(file: UploadFile = File(...)):
    if not file.filename or not file.filename.lower().endswith(".nwb"):
        raise HTTPException(400, "Upload must be an .nwb file.")
    dataset_id = str(uuid4())
    target = DATA_DIR / f"{dataset_id}.nwb"
    size = 0
    try:
        with target.open("wb") as out:
            while chunk := await file.read(1024 * 1024):
                size += len(chunk)
                if size > MAX_UPLOAD_MB * 1024 * 1024:
                    raise HTTPException(413, f"Upload exceeds {MAX_UPLOAD_MB} MB limit.")
                out.write(chunk)
        metadata = inspect_nwb(str(target))
        meta = {k: metadata.get(k) for k in ["session_id","subject_id","n_rois","n_trials","sampling_rate_hz","duration_s"]}
        execute("INSERT INTO datasets(id,name,path,metadata,uploaded_at) VALUES(?,?,?,?,?)",
                (dataset_id, file.filename, str(target), json.dumps(meta), now_iso()))
        return dataset_dict(fetch_one("SELECT * FROM datasets WHERE id=?", (dataset_id,)))
    except HTTPException:
        target.unlink(missing_ok=True); raise
    except Exception as e:
        target.unlink(missing_ok=True)
        raise HTTPException(422, f"Could not read this NWB file: {e}")

@app.get("/datasets/{dataset_id}", response_model=DatasetDetail)
def dataset_detail(dataset_id: str):
    row = get_dataset(dataset_id)
    meta = inspect_nwb(row["path"])
    return {**dataset_dict(row), "description": meta.get("description"), "rois": meta["rois"], "stimulation_epochs": meta["stimulation_epochs"]}

@app.delete("/datasets/{dataset_id}", status_code=204)
def delete_dataset(dataset_id: str):
    row = get_dataset(dataset_id)
    Path(row["path"]).unlink(missing_ok=True)
    execute("DELETE FROM datasets WHERE id=?", (dataset_id,))

@app.get("/datasets/{dataset_id}/traces/{roi_id}", response_model=Trace)
def dataset_trace(dataset_id: str, roi_id: str):
    row = get_dataset(dataset_id)
    try:
        t, y = extract_trace(row["path"], roi_id)
        return {"roi_id": roi_id, "time_s": t, "dff": y}
    except Exception as e: raise HTTPException(422, str(e))

@app.get("/preprocessing/runs", response_model=list[PreprocessingRun])
def list_preprocessing():
    rows = fetch_all("SELECT * FROM preprocessing ORDER BY created_at DESC")
    return [prep_public(r) for r in rows]

def prep_public(r):
    return {"id":r["id"],"dataset_id":r["dataset_id"],"status":r["status"],"created_at":r["created_at"],
            "config":json.loads(r["config"]),"n_samples":r["n_samples"],"n_features":r["n_features"],"error":r["error"]}

@app.post("/preprocessing/runs", response_model=PreprocessingRun)
def create_preprocessing(req: PreprocessingRequest):
    ds = get_dataset(req.dataset_id)
    rid = str(uuid4()); created = now_iso(); config = req.config.model_dump()
    execute("INSERT INTO preprocessing(id,dataset_id,status,created_at,config) VALUES(?,?,?,?,?)",
            (rid, req.dataset_id, "running", created, json.dumps(config)))
    try:
        meta = inspect_nwb(ds["path"])
        epochs = meta["stimulation_epochs"]
        if not epochs:
            raise ValueError("No stimulation epochs were found in NWB interval tables. Add/verify stimulation annotations before preprocessing.")
        rows = []
        for roi in meta["rois"]:
            t, signal = extract_trace(ds["path"], roi["id"])
            processed = preprocess_trace(t, signal, epochs, config)
            for ep in epochs:
                start, stop = ep["start_s"], ep["stop_s"]
                mask = (np.asarray(t) >= start) & (np.asarray(t) <= stop + config["post_stimulus_s"])
                if not np.any(mask): continue
                # One labelled sample per ROI x stimulation epoch; target is observed peak ΔF/F.
                segment = processed[mask]
                rows.append({**{k: ep.get(k) for k in FEATURES},
                             "target_dff": float(np.max(segment))})
        rows = [r for r in rows if all(r.get(k) is not None for k in FEATURES)]
        if len(rows) < 1:
            raise ValueError("No usable stimulation trials with complete wavelength, power, frequency, pulse width and duration metadata were found.")
        result_path = ARTIFACT_DIR / f"prep_{rid}.json"
        result_path.write_text(json.dumps(rows), encoding="utf-8")
        execute("UPDATE preprocessing SET status='completed',result_path=?,n_samples=?,n_features=? WHERE id=?",
                (str(result_path), len(rows), len(FEATURES), rid))
    except Exception as e:
        execute("UPDATE preprocessing SET status='failed',error=? WHERE id=?", (str(e), rid))
    return prep_public(fetch_one("SELECT * FROM preprocessing WHERE id=?", (rid,)))

@app.get("/models", response_model=list[TrainedModel])
def list_models():
    return [model_public(r) for r in fetch_all("SELECT * FROM models ORDER BY created_at DESC")]

def model_public(r):
    return {"id":r["id"],"name":r["name"],"algorithm":r["algorithm"],"status":r["status"],
            "created_at":r["created_at"],"preprocessing_run_id":r["preprocessing_run_id"],
            "hyperparameters":json.loads(r["hyperparameters"]),
            "metrics":json.loads(r["metrics"]) if r["metrics"] else None,
            "feature_importances":json.loads(r["feature_importances"]) if r["feature_importances"] else None,
            "error":r["error"]}

@app.post("/models/train", response_model=TrainedModel)
def train(req: TrainRequest):
    prep = fetch_one("SELECT * FROM preprocessing WHERE id=?", (req.preprocessing_run_id,))
    if not prep: raise HTTPException(404, "Preprocessing run not found")
    mid = str(uuid4()); created = now_iso(); params = req.hyperparameters
    execute("""INSERT INTO models(id,algorithm,status,created_at,preprocessing_run_id,hyperparameters)
               VALUES(?,?,?,?,?,?)""", (mid, req.algorithm, "running", created, req.preprocessing_run_id, json.dumps(params)))
    try:
        if prep["status"] != "completed" or not prep["result_path"]:
            raise ValueError("Only completed preprocessing runs can be used for training.")
        rows = json.loads(Path(prep["result_path"]).read_text(encoding="utf-8"))
        artifact = ARTIFACT_DIR / f"model_{mid}.joblib"
        metrics, observed, predicted, importances = train_model(rows, req.algorithm, params, req.test_size, req.random_seed, req.cv_folds, artifact)
        execute("UPDATE models SET status='completed',artifact_path=?,metrics=?,feature_importances=?,evaluation=? WHERE id=?",
                (str(artifact), json.dumps(metrics), json.dumps(importances) if importances else None,
                 json.dumps({"observed":observed,"predicted":predicted}), mid))
    except Exception as e:
        execute("UPDATE models SET status='failed',error=? WHERE id=?", (str(e), mid))
    return model_public(fetch_one("SELECT * FROM models WHERE id=?", (mid,)))

@app.get("/models/{model_id}/evaluation", response_model=ModelEvaluation)
def evaluation(model_id: str):
    row = fetch_one("SELECT * FROM models WHERE id=?", (model_id,))
    if not row: raise HTTPException(404, "Model not found")
    if row["status"] != "completed" or not row["evaluation"]:
        raise HTTPException(409, "Model evaluation is available only for completed models.")
    return {"model_id":model_id, **json.loads(row["evaluation"])}

@app.get("/predictions", response_model=list[Prediction])
def list_predictions():
    out = []
    for r in fetch_all("SELECT * FROM predictions ORDER BY created_at DESC"):
        out.append({"id":r["id"],"model_id":r["model_id"],"created_at":r["created_at"],
                    "stimulation":json.loads(r["stimulation"]),**json.loads(r["result"])})
    return out

@app.post("/predictions", response_model=Prediction)
def predict(req: PredictionRequest):
    row = fetch_one("SELECT * FROM models WHERE id=?", (req.model_id,))
    if not row: raise HTTPException(404, "Model not found")
    if row["status"] != "completed" or not row["artifact_path"] or not Path(row["artifact_path"]).exists():
        raise HTTPException(409, "Only completed models can generate predictions.")
    import joblib
    model = joblib.load(row["artifact_path"])
    stim = req.stimulation.model_dump()
    x = np.asarray([[stim[k] for k in FEATURES]], dtype=float)
    peak = float(model.predict(x)[0])
    if not np.isfinite(peak): raise HTTPException(422, "Model returned a non-finite prediction.")
    # The fitted model predicts a trial-level peak response, not a time-resolved waveform.
    # Return a constant-valued trace only if explicitly marked as a scalar estimate? Contract expects curve:
    # refuse to fabricate temporal dynamics; require frontend contract enhancement for honest scalar output.
    raise HTTPException(501, "This trained model predicts peak ΔF/F only. A scientifically valid time-resolved waveform requires a temporal-response model and suitable training data. Update the frontend to display a scalar peak estimate or implement a validated temporal model.")

@app.post("/reports", response_model=Report)
def create_report_endpoint(req: ReportRequest):
    if not req.model_ids: raise HTTPException(400, "Select at least one model.")
    models = []
    for mid in req.model_ids:
        row = fetch_one("SELECT * FROM models WHERE id=?", (mid,))
        if not row: raise HTTPException(404, f"Model {mid} not found.")
        models.append(model_public(row))
    rid = str(uuid4()); created = now_iso()
    suffix = req.format
    path = REPORT_DIR / f"{rid}.{suffix}"
    try:
        create_report(path, req.format, req.title, models)
    except Exception as e: raise HTTPException(500, f"Report generation failed: {e}")
    execute("INSERT INTO reports(id,title,created_at,format,path) VALUES(?,?,?,?,?)",
            (rid, req.title, created, req.format, str(path)))
    return {"id":rid,"title":req.title,"created_at":created,"format":req.format,"download_url":f"/reports/{rid}/download"}

@app.get("/reports", response_model=list[Report])
def list_reports():
    return [{"id":r["id"],"title":r["title"],"created_at":r["created_at"],"format":r["format"],
             "download_url":f"/reports/{r['id']}/download"} for r in fetch_all("SELECT * FROM reports ORDER BY created_at DESC")]

@app.get("/reports/{report_id}/download")
def download_report(report_id: str):
    row = fetch_one("SELECT * FROM reports WHERE id=?", (report_id,))
    if not row or not Path(row["path"]).exists(): raise HTTPException(404, "Report not found.")
    return FileResponse(row["path"], filename=Path(row["path"]).name)
