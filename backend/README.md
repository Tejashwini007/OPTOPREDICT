# OptoPredict Backend

FastAPI backend starter matching the Lovable frontend API contract.

## Important scientific scope

This implementation inspects NWB files and supports common NWB `Fluorescence` /
`RoiResponseSeries` data layouts. It only creates preprocessing samples when
stimulation epochs and all required stimulation covariates are explicitly
present in NWB interval metadata.

The current ML pipeline predicts **trial-level peak ΔF/F** from five stimulation
parameters. It does **not** predict a validated time-resolved waveform. The
`POST /predictions` endpoint intentionally returns HTTP 501 rather than inventing
a time course. The frontend should be adjusted to display a scalar peak estimate,
or a temporal model must be designed and validated using appropriate recordings.

The NWB schema in DANDI:001528 must be inspected against actual files before
claiming full dataset compatibility. Do not interpret missing stimulation
metadata as zero or infer it from filenames.

## Local setup

Python 3.11 is recommended.

```bash
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
source .venv/bin/activate

pip install -r requirements.txt
copy .env.example .env   # Windows; optional
uvicorn app.main:app --reload
```

API docs: http://127.0.0.1:8000/docs

## CORS

Set `CORS_ORIGINS` to the exact deployed frontend origin, comma-separated.
Example: `https://your-project.vercel.app`.

## Storage / deployment

This starter stores uploaded NWB files, SQLite metadata, model artifacts and
reports under `STORAGE_DIR`. For deployment, attach persistent storage (for
example a persistent disk) and set `STORAGE_DIR` to its mount path. Without a
persistent disk, local files may be lost on redeploy/restart. Large NWB files
should not be committed to Git.

Set `MAX_UPLOAD_MB` to an appropriate limit. Hosting provider request-size and
timeout limits may be lower than this setting.

## API endpoints

- `GET /health`
- `GET, POST /datasets`
- `GET, DELETE /datasets/{id}`
- `GET /datasets/{id}/traces/{roi_id}`
- `GET, POST /preprocessing/runs`
- `GET, POST /models` (`POST /models/train`)
- `GET /models/{id}/evaluation`
- `GET, POST /predictions`
- `GET, POST /reports`
- `GET /reports/{id}/download`

All JSON fields use snake_case and FastAPI validation errors use `detail`.

## Known limitations before production

1. Verify DANDI:001528 NWB structures and optogenetic event annotations using
   representative files; support additional structures as required.
2. Validate orientation/ROI indexing for the actual RoiResponseSeries.
3. The `neuropil_correction` setting is accepted by the API but is not applied
   yet; a valid neuropil signal series and ROI mapping are needed.
4. `indicator`, `opsin`, and `brain_region` are not inferred unless explicitly
   mapped from known NWB metadata.
5. Current trial-level model uses a random train/test split. For scientific
   evaluation, implement grouped splitting by subject/session to prevent
   leakage between related trials before reporting final performance.
6. Hyperparameters should be validated and tuned for the study design.
7. Time-resolved predictions are intentionally not fabricated. Current model
   predicts peak response only and the API endpoint returns 501 until frontend
   and model contract are aligned.
8. The training implementation reports test metrics and CV statistics, but
   only the API-contract metrics (R², RMSE, MAE) are returned to the frontend.

## Security

This is a research prototype, not a hardened multi-user service. Add
authentication, authorization, upload scanning, rate limiting, request
quotas, secure object storage, and operational monitoring before public use.
Do not expose it publicly with sensitive recordings until these controls exist.
