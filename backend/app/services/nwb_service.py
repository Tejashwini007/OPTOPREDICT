"""NWB inspection and fluorescence extraction.

This deliberately supports common NWB fluorescence layouts and fails clearly
when a file uses an unsupported layout. It does not infer optogenetic metadata
from unrelated fields.
"""
from pathlib import Path
import numpy as np
from pynwb import NWBHDF5IO

def inspect_nwb(path: str):
    with NWBHDF5IO(path, "r", load_namespaces=True) as io:
        nwb = io.read()
        rois = []
        series = []
        for module_name, module in nwb.processing.items():
            for interface_name, interface in module.data_interfaces.items():
                if interface.__class__.__name__ == "Fluorescence":
                    for name, rrs in interface.roi_response_series.items():
                        data = rrs.data
                        shape = getattr(data, "shape", None)
                        if shape and len(shape) >= 2:
                            n = int(shape[-1] if shape[0] < shape[-1] else shape[0])
                            series.append((name, rrs, shape))
                            rois.extend([{"id": str(i), "label": f"ROI {i}"} for i in range(n)])
        # Remove duplicate ROI descriptors while preserving order.
        unique = {r["id"]: r for r in rois}
        epochs = []
        try:
            if nwb.intervals:
                for table_name, table in nwb.intervals.items():
                    df = table.to_dataframe()
                    for _, row in df.iterrows():
                        start, stop = row.get("start_time"), row.get("stop_time")
                        if start is None or stop is None:
                            continue
                        epochs.append({
                            "start_s": float(start), "stop_s": float(stop),
                            "wavelength_nm": _number(row, ["wavelength_nm", "wavelength"]),
                            "power_mw": _number(row, ["power_mw", "power"]),
                            "frequency_hz": _number(row, ["frequency_hz", "frequency"]),
                            "pulse_width_ms": _number(row, ["pulse_width_ms", "pulse_width"]),
                        })
        except Exception:
            epochs = []
        duration = None
        sampling = None
        if series:
            rrs = series[0][1]
            timestamps = getattr(rrs, "timestamps", None)
            if timestamps is not None:
                ts = np.asarray(timestamps[:], dtype=float)
                if len(ts) > 1:
                    duration = float(ts[-1] - ts[0])
                    sampling = float(1 / np.median(np.diff(ts)))
            elif getattr(rrs, "rate", None):
                sampling = float(rrs.rate)
                duration = float(rrs.data.shape[0] / sampling)
        return {
            "session_id": str(nwb.session_id) if nwb.session_id else None,
            "subject_id": str(nwb.subject.subject_id) if nwb.subject and nwb.subject.subject_id else None,
            "description": nwb.session_description,
            "n_rois": len(unique) or None,
            "n_trials": len(epochs) or None,
            "sampling_rate_hz": sampling,
            "duration_s": duration,
            "rois": list(unique.values()),
            "stimulation_epochs": epochs,
            "series_names": [x[0] for x in series],
        }

def _number(row, keys):
    for key in keys:
        value = row.get(key)
        try:
            if value is not None and np.isfinite(float(value)):
                return float(value)
        except Exception:
            pass
    return None

def extract_trace(path: str, roi_id: str):
    with NWBHDF5IO(path, "r", load_namespaces=True) as io:
        nwb = io.read()
        for module in nwb.processing.values():
            for interface in module.data_interfaces.values():
                if interface.__class__.__name__ != "Fluorescence":
                    continue
                for rrs in interface.roi_response_series.values():
                    data = np.asarray(rrs.data[:], dtype=float)
                    if data.ndim != 2:
                        continue
                    # NWB ROI response arrays are usually time x ROI.
                    if data.shape[0] < data.shape[1] and data.shape[0] < 1000:
                        data = data.T
                    idx = int(roi_id)
                    if idx < 0 or idx >= data.shape[1]:
                        continue
                    if rrs.timestamps is not None:
                        times = np.asarray(rrs.timestamps[:], dtype=float)
                    else:
                        rate = float(rrs.rate)
                        times = float(rrs.starting_time) + np.arange(data.shape[0]) / rate
                    return times.tolist(), data[:, idx].tolist()
        raise ValueError("No supported Fluorescence/RoiResponseSeries trace found for this ROI.")
