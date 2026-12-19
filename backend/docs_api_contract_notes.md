# Frontend contract notes

- JSON is snake_case.
- FastAPI errors use `{"detail": "..."}`
- CORS origins must be configured with the exact published frontend origin.
- Preprocessing runs and models are only accepted downstream when completed.
- `time_s` in prediction means seconds from stimulation onset.
- Current backend intentionally does not return a fabricated time series:
  model training target is peak ΔF/F. Frontend should add a scalar peak-response
  prediction display, or the scientific team must define and validate a
  time-resolved modelling approach.
