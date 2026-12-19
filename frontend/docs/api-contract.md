# OptoPredict — FastAPI contract

The frontend calls these endpoints relative to the backend base URL (set in the app under
Connection settings, or `VITE_API_BASE_URL`). JSON is snake_case. Errors use FastAPI's
`{"detail": "..."}` body. Enable `CORSMiddleware` for the frontend origin.

Exact field definitions live in `src/lib/api/types.ts`; the pydantic models should mirror them.

| Method | Path | Request | Response |
| --- | --- | --- | --- |
| GET | `/health` | – | `HealthStatus` |
| GET | `/datasets` | – | `DatasetSummary[]` |
| POST | `/datasets` | multipart, field `file` (.nwb) | `DatasetSummary` |
| GET | `/datasets/{id}` | – | `DatasetDetail` |
| DELETE | `/datasets/{id}` | – | 204 |
| GET | `/datasets/{id}/traces/{roi_id}` | – | `Trace` |
| GET | `/preprocessing/runs` | – | `PreprocessingRun[]` |
| POST | `/preprocessing/runs` | `{dataset_id, config: PreprocessingConfig}` | `PreprocessingRun` |
| GET | `/models` | – | `TrainedModel[]` |
| POST | `/models/train` | `TrainRequest` | `TrainedModel` |
| GET | `/models/{id}/evaluation` | – | `ModelEvaluation` |
| GET | `/predictions` | – | `Prediction[]` |
| POST | `/predictions` | `PredictionRequest` | `Prediction` |
| GET | `/reports` | – | `Report[]` |
| POST | `/reports` | `ReportRequest` | `Report` |

Notes

- `algorithm` is one of `random_forest`, `svr`, `gradient_boosting`; `hyperparameters` keys are
  the scikit-learn argument names (`null` means Python `None`).
- Run `status` is `queued | running | completed | failed`. Only `completed` runs/models are
  offered as inputs to later steps.
- Metrics (`r2`, `rmse`, `mae`) are computed on the held-out test set by the backend.
- `Report.download_url` may be absolute or relative to the base URL.
