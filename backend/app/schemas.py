from datetime import datetime
from typing import Any, Literal
from pydantic import BaseModel, Field, ConfigDict

class HealthStatus(BaseModel):
    status: str
    version: str | None = None

class DatasetSummary(BaseModel):
    id: str
    name: str
    session_id: str | None = None
    subject_id: str | None = None
    n_rois: int | None = None
    n_trials: int | None = None
    sampling_rate_hz: float | None = None
    duration_s: float | None = None
    size_bytes: int | None = None
    uploaded_at: datetime | None = None

class RoiInfo(BaseModel):
    id: str
    label: str | None = None

class StimulationEpoch(BaseModel):
    start_s: float
    stop_s: float
    wavelength_nm: float | None = None
    power_mw: float | None = None
    frequency_hz: float | None = None
    pulse_width_ms: float | None = None

class DatasetDetail(DatasetSummary):
    description: str | None = None
    indicator: str | None = None
    opsin: str | None = None
    brain_region: str | None = None
    rois: list[RoiInfo] = []
    stimulation_epochs: list[StimulationEpoch] = []

class Trace(BaseModel):
    roi_id: str
    time_s: list[float]
    dff: list[float]

class PreprocessingConfig(BaseModel):
    baseline_method: Literal["percentile", "pre_stimulus_mean", "sliding_window"] = "pre_stimulus_mean"
    baseline_percentile: float = Field(20, ge=0, le=100)
    baseline_window_s: float = Field(1.0, gt=0)
    neuropil_correction: bool = False
    neuropil_coefficient: float = Field(0.7, ge=0)
    detrend: bool = False
    smoothing_window_frames: int = Field(1, ge=1)
    normalization: Literal["none", "zscore", "minmax"] = "none"
    pre_stimulus_s: float = Field(1.0, gt=0)
    post_stimulus_s: float = Field(2.0, gt=0)

class PreprocessingRequest(BaseModel):
    dataset_id: str
    config: PreprocessingConfig

class PreprocessingRun(BaseModel):
    id: str
    dataset_id: str
    status: Literal["queued", "running", "completed", "failed"]
    created_at: datetime
    config: PreprocessingConfig
    n_samples: int | None = None
    n_features: int | None = None
    error: str | None = None

class TrainRequest(BaseModel):
    preprocessing_run_id: str
    algorithm: Literal["random_forest", "svr", "gradient_boosting"]
    hyperparameters: dict[str, Any] = {}
    test_size: float = Field(0.2, gt=0, lt=1)
    cv_folds: int = Field(3, ge=2)
    random_seed: int = 42

class ModelMetrics(BaseModel):
    r2: float | None = None
    rmse: float | None = None
    mae: float | None = None

class FeatureImportance(BaseModel):
    feature: str
    importance: float

class TrainedModel(BaseModel):
    id: str
    name: str | None = None
    algorithm: str
    status: Literal["queued", "running", "completed", "failed"]
    created_at: datetime
    preprocessing_run_id: str
    hyperparameters: dict[str, Any]
    metrics: ModelMetrics | None = None
    feature_importances: list[FeatureImportance] | None = None
    error: str | None = None

class ModelEvaluation(BaseModel):
    model_id: str
    observed: list[float]
    predicted: list[float]

class StimulationParams(BaseModel):
    wavelength_nm: float
    power_mw: float
    frequency_hz: float
    pulse_width_ms: float
    duration_s: float

class PredictionRequest(BaseModel):
    model_id: str
    stimulation: StimulationParams
    roi_id: str | None = None

class Prediction(BaseModel):
    id: str
    model_id: str
    created_at: datetime
    stimulation: StimulationParams
    time_s: list[float]
    predicted_dff: list[float]
    lower: list[float] | None = None
    upper: list[float] | None = None
    peak_dff: float | None = None
    time_to_peak_s: float | None = None

class ReportRequest(BaseModel):
    title: str
    model_ids: list[str]
    format: Literal["pdf", "html", "csv"] = "pdf"

class Report(BaseModel):
    id: str
    title: str
    created_at: datetime
    format: str
    download_url: str
