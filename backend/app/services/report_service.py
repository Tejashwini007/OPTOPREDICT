import csv, io
from pathlib import Path
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

def create_report(path: Path, fmt: str, title: str, models: list):
    if fmt == "json":  # internal helper only
        path.write_text(str(models), encoding="utf-8")
    elif fmt == "html":
        rows = "".join(
            f"<tr><td>{m.get('id')}</td><td>{m.get('algorithm')}</td><td>{m.get('metrics') or 'Not evaluated'}</td></tr>"
            for m in models
        )
        path.write_text(f"<!doctype html><html><head><meta charset='utf-8'><title>{title}</title></head><body><h1>{title}</h1><table border='1'><tr><th>Model</th><th>Algorithm</th><th>Metrics</th></tr>{rows}</table></body></html>", encoding="utf-8")
    elif fmt == "csv":
        with path.open("w", newline="", encoding="utf-8") as f:
            writer = csv.writer(f)
            writer.writerow(["model_id", "algorithm", "status", "metrics"])
            for m in models:
                writer.writerow([m.get("id"), m.get("algorithm"), m.get("status"), m.get("metrics")])
    elif fmt == "pdf":
        c = canvas.Canvas(str(path), pagesize=letter)
        c.setTitle(title)
        y = 750
        c.setFont("Helvetica-Bold", 16); c.drawString(50, y, title); y -= 35
        c.setFont("Helvetica", 10)
        for m in models:
            lines = [
                f"Model: {m.get('id')}",
                f"Algorithm: {m.get('algorithm')}",
                f"Status: {m.get('status')}",
                f"Metrics: {m.get('metrics') or 'Not available'}",
                ""
            ]
            for line in lines:
                if y < 60:
                    c.showPage(); y = 750; c.setFont("Helvetica", 10)
                c.drawString(50, y, line[:110]); y -= 16
        c.save()
    else:
        raise ValueError("Unsupported report format.")
