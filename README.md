# NovaERP

Modern web application template built with **Next.js (App Router + Tailwind CSS)**, **FastAPI**, and **PostgreSQL**, featuring **Device-Aware Email OTP Authentication**:

- **Email OTP Login**: New devices verify once with a 6-digit SHA-256 hashed OTP sent via email.
- **Trusted Device Persistence**: Verified devices are stored in PostgreSQL (`app_trusted_devices`), allowing future logins from the same device without OTP.
- **Security & Devices Panel**: View and revoke trusted devices at any time.
- **Standardized PostgreSQL Schema**: Every table (`sc_companyinfo` (`company_id`), `app_users` (`user_no`), `app_trusted_devices` (`device_no`), `app_otp_codes` (`otp_no`)) uses an auto-generated integer primary key and the 6 mandatory audit/company columns (`is_active`, `created_by`, `created_at`, `updated_by`, `update_at`, `company_no`).

## Quick Start

### 1. Backend (FastAPI)
```powershell
cd backend
.\.venv\Scripts\python -m app.init_db
.\.venv\Scripts\uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (Next.js)
```powershell
cd frontend
npm run dev
```

### 3. Default Admin Account
- **Email:** `admin@novaerp.com`
- **Password:** `Admin@123`
