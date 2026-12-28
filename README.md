# NovaERP

Enterprise Resource Planning (ERP) platform built with **Next.js (App Router + Tailwind CSS + Framer Motion)**, **FastAPI**, and **PostgreSQL**, featuring **Device-Aware Email OTP Authentication**, **Real-Time WebSocket Live Chat & Notifications**, and modular ERP workspaces.

## Project Structure

```text
NovaERP/
├── backend/
│   ├── app/
│   │   ├── api/                 # Core auth, dashboard & WebSocket API routes + dependencies
│   │   ├── core/                # Config, database, security, rate limiting, email, WS hub
│   │   ├── models/              # SQLAlchemy ORM models (with audit mixin)
│   │   ├── modules/             # Modular ERP domains (router / schemas / service)
│   │   │   ├── live_chat/
│   │   │   ├── material_management/
│   │   │   └── procurement/
│   │   ├── schemas/             # Core auth/company Pydantic schemas
│   │   ├── init_db.py           # Database initializer & seed script
│   │   └── main.py              # FastAPI entrypoint
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── app/                 # Next.js App Router pages & layouts
│   │   ├── components/          # Shared UI, layout, auth, and commerce components
│   │   ├── config/              # Motion presets, navigation, commerce config
│   │   ├── lib/                 # API client, WebSocket URL builder, device fingerprint, formatters
│   │   ├── modules/             # Self-contained feature modules
│   │   │   ├── live-chat/
│   │   │   ├── material-management/
│   │   │   ├── pos/
│   │   │   ├── procurement/
│   │   │   ├── sales/
│   │   │   └── shared/
│   │   ├── providers/           # Motion, Realtime WebSocket, Theme, and Toast providers
│   │   └── types/               # Shared TypeScript interfaces
│   ├── Dockerfile
│   └── package.json
├── database/
│   ├── schema.sql               # PostgreSQL reference schema
│   └── migrations/              # Ordered SQL migration scripts
├── docker-compose.yml
└── render.yaml
```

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
