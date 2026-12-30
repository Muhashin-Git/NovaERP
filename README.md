# NovaERP

World-standard Enterprise Resource Planning (ERP) platform built with **Next.js 15 (App Router + Tailwind CSS + Framer Motion)**, **FastAPI**, and **PostgreSQL**.

## Core Enterprise Capabilities

- **Executive Command Overview (`/dashboard`)** — Live multi-tenant PostgreSQL telemetry across POS & omnichannel revenue, procurement POs & AI 3-way matches, inventory/stores, and Zero-Trust security posture.
- **Material Management (`/material-management`)** — Full 32-screen store & inventory suite including 5-tab Item Master Catalog (`All Setup`), 3-tab Store & Privilege Governance (`Store Setup`), 16 operational transactions (PR, GRN, QA, Requisitions, Issues, Audits, Reconciliation), and 14 reports.
- **Procurement & Vendor Portal (`/procurement`, `/vendor-portal`)** — Full 16-screen procure-to-pay workflow (Committees, Suppliers, RFQs, Proposals, Quotation Comparisons, POs, PO Verify, **AI Invoice OCR 3-Way Match**, Payments & Vendor Ledgers) plus the Self-Service Vendor Portal with AI-scored bids and 1-click PO/GRN awards.
- **Sales, Payments & E-Commerce (`/sales`, `/payments`, `/ecommerce`)** — Omnichannel sales, settlement & storefront views paired with the **Offline-First PWA POS Terminal** (`/sales/forms/transaction/point-of-sales` & `/pos`) with IndexedDB queue, idempotent PostgreSQL batch sync, split tenders, shift drawer reconciliation, and thermal receipt printing.
- **Omnichannel Integrations Hub (`/integrations`)** — Payment gateways (**SSLCommerz, bKash, Nagad, Stripe**), E-Commerce storefronts (**Shopify, WooCommerce**), Couriers (**Pathao, Steadfast, RedX**), live synced transactions, and **HMAC-SHA256 signed webhooks**.
- **AI Copilot (`/ai-copilot`)** — RBAC/ABAC-aware bilingual (English & বাংলা) LLM ERP assistant with auditable tool execution and zero-trust permission gating.
- **Real-Time Live Chat (`/chat`)** — WebSocket-powered team channels, direct messages, typing indicators, presence, file attachments, and integrated Nova Assistant.
- **Enterprise User & Security Control (`/user-access-control`)** — RBAC + ABAC isolation, Segregation of Duties (SoD), Argon2id password policy, TOTP/Email MFA, active session/device governance, multi-level JIT access approvals, and tamper-resistant **SHA-256 hash-chained audit logs**.

## Project Structure

```text
NovaERP/
├── backend/
│   ├── app/
│   │   ├── api/                         # Core auth, executive dashboard & WebSocket routes + deps
│   │   ├── core/                        # Config, database, Argon2id/TOTP security, rate limit, email, WS hub
│   │   ├── models/                      # Domain-driven SQLAlchemy ORM models
│   │   │   ├── auth.py                  # Companies, users, trusted devices & OTP challenges
│   │   │   ├── ai_copilot.py            # AI Copilot sessions/messages & AI Invoice 3-Way Match
│   │   │   ├── integrations.py          # Omnichannel connectors, webhooks, deliveries & sync ledger
│   │   │   ├── live_chat.py             # Chat rooms, memberships & messages
│   │   │   ├── material_management.py   # Item catalog, UoMs, groups, types, stores & privileges
│   │   │   ├── pos.py                   # Offline-first POS shifts & receipts
│   │   │   ├── procurement.py           # Suppliers, RFQs, bids, POs, PO lines, GRNs & GRN lines
│   │   │   └── user_access_control.py   # 21 normalized sec_* Enterprise IAM & audit tables
│   │   ├── modules/                     # Domain-driven FastAPI feature modules
│   │   │   ├── ai_copilot/              # RBAC-aware LLM Copilot & AI Invoice OCR 3-Way Match
│   │   │   ├── integrations/            # Payment/E-Commerce/Courier connectors & HMAC webhooks
│   │   │   ├── live_chat/               # Real-time team chat & Nova Assistant
│   │   │   ├── material_management/     # Master item catalog & store privilege APIs
│   │   │   ├── pos/                     # Idempotent offline-first POS batch sync & ledger
│   │   │   ├── procurement/             # Procurement live overview & menu contract
│   │   │   ├── user_access_control/     # Enterprise IAM (routes/ + services/ + schemas + constants)
│   │   │   └── vendor_portal/           # Suppliers, RFQs, AI bid scoring & 1-click PO awards
│   │   ├── schemas/                     # Core auth/company Pydantic v2 schemas
│   │   ├── init_db.py                   # Database initializer & seed script
│   │   └── main.py                      # FastAPI application entrypoint
│   ├── tests/
│   │   ├── test_enterprise_modules.py   # E2E AI Copilot, OCR 3-Way, POS Sync, Integrations & Vendor Portal
│   │   └── test_uac_security.py         # Automated Enterprise IAM, RBAC/ABAC, MFA & audit chain suite
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── public/                          # PWA manifest & Service Worker
│   ├── src/
│   │   ├── app/                         # Next.js App Router pages & layouts
│   │   ├── components/                  # Auth, Layout Shell, Command Palette & UI primitives
│   │   ├── config/                      # Motion presets, enterprise navigation & login showcase
│   │   ├── lib/                         # API client, WebSocket client, PWA/IndexedDB sync, formatters
│   │   ├── modules/                     # Self-contained feature modules
│   │   │   ├── ai-copilot/              # AI Copilot & AI Invoice 3-Way Match workspaces
│   │   │   ├── integrations/            # Omnichannel Connectors & HMAC Webhooks hub
│   │   │   ├── live-chat/               # Team chat workspace & floating chat dock
│   │   │   ├── material-management/     # All Setup & Store Setup workspaces
│   │   │   ├── pos/                     # Offline-first Point Of Sales terminal
│   │   │   ├── procurement/             # Procurement module definition
│   │   │   ├── sales/                   # Sales module definition
│   │   │   ├── shared/                  # Shared ERP registry, overview, screen workspace & primitives
│   │   │   ├── user-access-control/     # Security Command Center + 10 IAM workspaces
│   │   │   └── vendor-portal/           # Self-Service Vendor Portal workspace
│   │   ├── providers/                   # Access (RBAC/menu), Motion, Realtime WS, Theme & Toast
│   │   └── types/                       # Shared TypeScript interfaces
│   ├── Dockerfile
│   └── package.json
├── database/
│   ├── schema.sql                       # PostgreSQL base reference schema
│   └── migrations/
│       ├── 001_rename_core_tables.sql
│       ├── 002_live_chat_tables.sql
│       ├── 003_user_access_control.sql  # 21 normalized sec_* tables, RLS & immutable audit trigger
│       └── 004_enterprise_ai_omnichannel.sql
├── docs/
│   └── USER_ACCESS_CONTROL.md           # Enterprise IAM architecture & API reference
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

### 3. Verification
```powershell
# Backend automated test suite (Enterprise Modules + UAC Security)
cd backend
$env:PYTHONPATH="."; .\.venv\Scripts\pytest.exe -v

# Frontend production build & TypeScript check
cd frontend
npm run build
```

### 4. Default Admin Account
- **Email:** `admin@novaerp.com`
- **Password:** `Admin@123`
