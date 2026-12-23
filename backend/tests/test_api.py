from __future__ import annotations

import io
from pathlib import Path
from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def _login_admin() -> str:
    res = client.post(
        "/api/auth/login",
        json={"email": "admin@firstoptiontech.com", "password": "FirstOption@2026"},
    )
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


def test_health():
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_protected_endpoint_requires_auth():
    res = client.get("/api/overview")
    assert res.status_code == 401


def test_live_overview_exact_figures():
    token = _login_admin()
    headers = {"Authorization": f"Bearer {token}"}
    res = client.get("/api/overview", headers=headers)
    assert res.status_code == 200
    data = res.json()
    k = data["kpis"]
    # Exact figure from raw CSV: 930 rows summing to 173,242,040.54
    assert k["total_records"] == 930
    assert abs(k["total_revenue"] - 173242040.54) < 0.01
    assert k["discount_lines"] == 2
    assert abs(k["discount_amount"] - 37000.0) < 0.01
    # Sample records must NOT leak into live figures
    assert k["total_records"] == 930


def test_branch_totals_match_overall():
    token = _login_admin()
    headers = {"Authorization": f"Bearer {token}"}
    res = client.get("/api/branches", headers=headers)
    assert res.status_code == 200
    data = res.json()
    branch_map = {b["branch"]: b["revenue"] for b in data["branches"]}
    assert abs(branch_map["Lagos"] - 90747973.54) < 0.01
    assert abs(branch_map["Port Harcourt"] - 59990760.00) < 0.01
    assert abs(branch_map["Abuja"] - 15075207.00) < 0.01
    assert abs(branch_map["Ibadan"] - 7428100.00) < 0.01
    assert abs(sum(branch_map.values()) - 173242040.54) < 0.01


def test_sample_mode_isolated():
    token = _login_admin()
    headers = {"Authorization": f"Bearer {token}"}
    res = client.get("/api/overview?only_sample=true", headers=headers)
    assert res.status_code == 200
    assert res.json()["kpis"]["total_records"] == 6


def test_exports_csv_and_xlsx():
    token = _login_admin()
    headers = {"Authorization": f"Bearer {token}"}
    r_csv = client.get("/api/transactions/export?format=csv", headers=headers)
    assert r_csv.status_code == 200
    assert "text/csv" in r_csv.headers["content-type"]
    lines = r_csv.text.strip().splitlines()
    assert len(lines) == 931  # header + 930 rows

    r_xlsx = client.get("/api/transactions/export?format=xlsx", headers=headers)
    assert r_xlsx.status_code == 200
    assert "spreadsheetml" in r_xlsx.headers["content-type"]
    assert len(r_xlsx.content) > 5000


def test_upload_preview_detects_duplicates():
    token = _login_admin()
    headers = {"Authorization": f"Bearer {token}"}
    csv_path = Path(__file__).resolve().parents[2] / "data" / "sales_data_2026.csv"
    content = csv_path.read_bytes()
    res = client.post(
        "/api/uploads/preview",
        headers=headers,
        files={"file": ("sales_data_2026.csv", io.BytesIO(content), "text/csv")},
        data={"is_sample": "false"},
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["duplicate_count"] == 930
    assert body["valid_count"] == 0


def test_filter_branch_and_year():
    token = _login_admin()
    headers = {"Authorization": f"Bearer {token}"}
    res = client.get("/api/overview?branch=Abuja&year=2025", headers=headers)
    assert res.status_code == 200
    assert res.json()["kpis"]["total_records"] == 138
