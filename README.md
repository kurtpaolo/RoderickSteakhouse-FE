# Roderick Steak House — Frontend Web App

> **Live Website (No Local Setup Needed):** [https://roderick-steakhouse.vercel.app](https://roderick-steakhouse.vercel.app)
>
> _Use the link above to explore the deployed app directly. Follow the instructions below only if you want to run it locally._

## Overview

Vue 3 + Vite + Tailwind CSS frontend for **Roderick Steak House**, providing both the public guest booking experience and the internal Staff/Admin management portal.

### Main Features

- **Guest Experience**:
  - Browse the live menu across 4 categories (Steaks, Wines, Sides, Desserts) with real-time availability.
  - Multi-step table reservation wizard with operating-hour rules (Wed–Sun lunch, daily dinner), real-time table availability across 4 dining zones, optional dish pre-ordering, and a simulated Demo Card Checkout (with Approve and Simulate Declined actions).
  - Personal booking history (`My Bookings`) with downloadable/printable official receipts and live automatic seating status (`Upcoming`, `In Progress`, `Completed`, `Voided`).
- **Admin & Staff Portal**:
  - Live dashboard KPIs, reservation table reassignment, management booking void with required reason, table maintenance controls, menu & dish photo management, real-time inventory stock adjustments, and a read-only database **Audit Log**.

---

## Quick Setup (Windows)

### Option 1 — One-Click Installer (`setup.bat`)

1. Place the provided `.env` file inside this folder (`RoderickSteakhouse-FE/.env`).
2. Double-click **`setup.bat`**.
   - Automatically installs **Node.js LTS + npm** (if missing), enables PowerShell `RemoteSigned` script execution for `npm`, and runs `npm install`.
   - Does **not** create or modify `.env`.
3. Open a **new terminal** in this folder and start the dev server:
   ```bash
   npm run dev
   ```
   Open `http://127.0.0.1:5173` in your browser.

### Option 2 — Manual Setup

**Prerequisites**: Node.js LTS (v18+ / v20+ / v22+) and npm.

1. Place the provided `.env` file inside this folder (`RoderickSteakhouse-FE/.env`).
2. Run:
   ```bash
   npm install
   npm run dev
   ```

---

## Environment Configuration

For local development, `.env` only needs:

```env
VITE_APP_NAME="Roderick Steak House"
VITE_API_BASE_URL="/api/v1"
```

During local development, Vite proxies `/api` requests automatically to the Laravel backend at `http://127.0.0.1:8000`. Make sure `RoderickSteakhouse-BE` is running (`php artisan serve`) before testing login, menu loading, or reservations.

---

## Useful Scripts

| Command           | Description                                                        |
| ----------------- | ------------------------------------------------------------------ |
| `npm run dev`     | Starts the Vite local development server (`http://127.0.0.1:5173`) |
| `npm run build`   | Builds the production bundle into `dist/`                          |
| `npm run preview` | Previews the production build locally                              |
