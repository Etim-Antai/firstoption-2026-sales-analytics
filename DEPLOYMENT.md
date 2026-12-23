# GitHub & Render Production Deployment Guide

## 1. Push to GitHub

From the project root (`firstoption-sales-dashboard`):
```bash
git init
git add .
git commit -m "Initial commit: FirstOption Sales Intelligence Dashboard"
git branch -M main
git remote add origin https://github.com/<your-org>/firstoption-sales-dashboard.git
git push -u origin main
```

> **Note:** `backend/.env`, local SQLite DBs, `node_modules/`, and `dist/` are already excluded in `.gitignore`. Consider deciding whether to keep `data/sales_data_2026.csv` in a **private** repository only.

## 2. Deploy Using Render Blueprint (`render.yaml`)

1. Sign in to [Render](https://render.com) and click **New + → Blueprint**.
2. Connect your GitHub repository containing `render.yaml`.
3. Render automatically provisions:
   - **PostgreSQL Database:** `firstoption-sales-db`
   - **Backend Web Service (FastAPI):** `firstoption-sales-api`
   - **Frontend Static Site (React + Vite):** `firstoption-sales-dashboard`
4. Set required secret environment variables when prompted:
   - `ADMIN_PASSWORD`: strong production administrator password.
   - Verify `CORS_ORIGINS` matches your actual frontend Render URL.
   - Verify `VITE_API_BASE_URL` on the frontend matches your actual backend Render URL (`https://<api-service>.onrender.com`).

## 3. Initial Production Data Load

Once `firstoption-sales-api` is live, open the Render **Shell** for the backend service and run:
```bash
python -m app.seed --real-csv ../data/sales_data_2026.csv
```
*(Or log in as Admin and upload the CSV directly via **Data Upload & Quality Audit** in the dashboard UI!)*

## 4. Production Security Checklist

- [ ] Set `ENVIRONMENT=production` (enforces PostgreSQL — disables SQLite fallback).
- [ ] Use a unique `JWT_SECRET_KEY` (Render auto-generates one via `generateValue: true`).
- [ ] Rotate `ADMIN_PASSWORD` immediately and create individual accounts for branch managers with `branch_scope`.
- [ ] Keep `CORS_ORIGINS` restricted strictly to your frontend domain.
- [ ] Verify `/api/health` returns `"database_dialect": "postgresql"`.
- [ ] Enable automated Render PostgreSQL backups for production durability.
