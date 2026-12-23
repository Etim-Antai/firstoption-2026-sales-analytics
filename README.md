
# FirstOption Sales Intelligence Dashboard

An enterprise web-based sales analytics and reporting platform built for **FirstOption Solar Energy Company**.

## Architecture

```
firstoption-sales-dashboard/
├── backend/                # Python FastAPI + SQLAlchemy 2.0 + PostgreSQL
│   ├── app/
│   │   ├── main.py         # App entrypoint, CORS, lifespan schema init
│   │   ├── config.py       # Env configuration (PostgreSQL prod / SQLite local fallback)
│   │   ├── database.py     # SQLAlchemy engine & sessions
│   │   ├── models.py       # User, SaleRecord, MonthlyTarget, UploadBatch
│   │   ├── auth.py         # PBKDF2-SHA256 hashing, JWT auth, RBAC
│   │   ├── data_utils.py   # CSV/XLSX parser, validation, dedup hash, categorization
│   │   ├── analytics.py    # Module aggregations, MoM & YoY comparisons
│   │   ├── seed.py         # Official CSV importer & isolated sample demo seeder
│   │   └── routers/        # auth, analytics, transactions, targets, uploads
│   ├── tests/test_api.py   # Accuracy & regression tests
│   └── requirements.txt
├── frontend/               # React 18 + Vite + TypeScript + Tailwind + Recharts
│   ├── public/logo.png     # FirstOption official brand logo
│   └── src/
│       ├── context/        # AuthContext & dynamic global FilterContext
│       ├── components/     # Layout, GlobalFilters, KpiCard, ChartCard
│       └── pages/          # 7 Dashboard Modules + Upload/Audit + Users + Login
├── data/
│   └── sales_data_2026.csv # Official historical dataset imported into local dev DB
├── render.yaml             # Render Blueprint (PostgreSQL + API + Static Site)
└── DEPLOYMENT.md           # Step-by-step GitHub + Render production guide
```

## Dashboard Modules

1. **Executive Overview** — Total revenue, invoices, units sold, unique customers, average transaction value, MoM & YoY growth, monthly trend, branch share, customer segment mix.
2. **Branch Performance** — Lagos, Port Harcourt, Abuja, and Ibadan rankings, revenue contributions, monthly trend comparison, and new customer acquisition.
3. **Salesperson Performance** — Individual rankings, revenue vs new customers, monthly trajectory, and target achievement.
4. **Product Analysis** — Solar category rollups, top products by revenue and by units sold.
5. **Customer Analysis** — New vs returning trends, customer segment performance, repeat buyer rate, and top 30 customers.
6. **Sales Transactions** — Searchable, sortable, paginated ledger with flagged-record filter, admin/manager corrections, and CSV / Excel (`.xlsx`) export.
7. **Target Monitoring** — Monthly branch and salesperson target vs actual tracking with full CRUD (zero fabricated official targets).
8. **Data Upload & Quality Audit** — Upload daily CSV/Excel sheets with preview, duplicate detection, warning/error reporting, and import batch history.
9. **User Management** — Role-based access control (`admin`, `manager`, `analyst`, `viewer`) with optional branch scoping.

## Verified Real Dataset Summary (`sales_data_2026.csv`)

- **930 line items** imported cleanly with **0 errors** and **0 dropped revenue**
- **Total Revenue:** `₦173,242,040.54` (`Lagos`: `₦90,747,973.54`, `Port Harcourt`: `₦59,990,760.00`, `Abuja`: `₦15,075,207.00`, `Ibadan`: `₦7,428,100.00`)
- **Total Units:** `8,608.50` (excluding 2 discount adjustment lines)
- **Invoices:** `471` numbered invoices + `5` blank-invoice receipts
- **Data Quality Items Flagged Transparently (never silently altered):**
  - 3 rows dated `12/7/2027` on invoice `13197` (flagged `future_date_anomaly` — likely typo for `12/7/2026`).
  - 5 rows with missing `Invoice_Number` and 6 rows with missing `Item`.
  - 2 `DISCOUNT` rows (`₦2,000` and `₦35,000`) stored with positive values as entered in the source sheet.
  - Raw status values (`Partner`, `Staff`, `End User`, `Call Out`, `Online Store`) preserved in `raw_status` and mapped transparently.
- **YoY Coverage:** 2025 covers Abuja (138 rows) and Lagos (1 row); 2026 covers all 4 branches (788 rows).
- **Sample/Demo Data:** 6 synthetic sales rows + 6 demo targets stored with `is_sample = true` and **excluded from live figures by default**.

## Local Development

### Backend
```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env  # set DATABASE_URL for PostgreSQL, or leave blank for SQLite dev
python -m app.seed --real-csv ..\data\sales_data_2026.csv
uvicorn app.main:app --reload --port 8000
```

### Frontend
```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Default local bootstrap account:
- Email: `admin@firstoptiontech.com`
- Password: `FirstOption@2026` *(change via `ADMIN_PASSWORD` env var in production!)*

## Running Tests
```powershell
cd backend
pytest -v
```

See [DEPLOYMENT.md](./DEPLOYMENT.md) for GitHub and Render production deployment instructions.

# firstoption-2026-sales-analytics
FirstOption Solar 2026 Sales Analytics Dashboard – A multi-branch reporting and business intelligence platform for monitoring sales performance, revenue, customers, products, and branch-level performance across Lagos, Abuja, Ibadan, and Port Harcourt.
