-- ============================================================================
-- NovaERP Phase 3 Migration: AI Copilot, AI Invoice OCR & 3-Way Match,
-- Offline-First POS Sync, Omnichannel Connectors & Webhooks, Vendor Portal
-- ============================================================================
-- Every table adheres to NovaERP's 6 mandatory audit/company columns:
--   is_active, created_by, created_at, updated_by, update_at, company_no

-- ----------------------------------------------------------------------------
-- 1. LLM-POWERED NOVA COPILOT (RBAC-AWARE)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS ai_copilot_sessions (
    session_no          SERIAL PRIMARY KEY,
    user_no             INTEGER NOT NULL REFERENCES app_users(user_no) ON DELETE CASCADE,
    title               VARCHAR(200) NOT NULL DEFAULT 'New Copilot Session',
    provider            VARCHAR(40) NOT NULL DEFAULT 'local-agent',
    model_name          VARCHAR(80) NOT NULL DEFAULT 'nova-erp-agent-v3',
    language_pref       VARCHAR(16) NOT NULL DEFAULT 'auto',
    last_message_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_active           SMALLINT DEFAULT 1,
    created_by          INTEGER,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by          INTEGER,
    update_at           TIMESTAMP,
    company_no          SMALLINT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS ai_copilot_messages (
    message_no          SERIAL PRIMARY KEY,
    session_no          INTEGER NOT NULL REFERENCES ai_copilot_sessions(session_no) ON DELETE CASCADE,
    role                VARCHAR(20) NOT NULL, -- 'user' | 'assistant' | 'tool'
    content             TEXT NOT NULL,
    provider            VARCHAR(40),
    model_name          VARCHAR(80),
    tool_calls_json     TEXT,
    citations_json      TEXT,
    suggested_actions_json TEXT,
    rbac_scope_json     TEXT,
    latency_ms          INTEGER,
    is_active           SMALLINT DEFAULT 1,
    created_by          INTEGER,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by          INTEGER,
    update_at           TIMESTAMP,
    company_no          SMALLINT NOT NULL DEFAULT 1
);

-- ----------------------------------------------------------------------------
-- 2. SELF-SERVICE VENDOR PORTAL (SUPPLIERS, RFQs, BIDS)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS vp_suppliers (
    supplier_no         SERIAL PRIMARY KEY,
    supplier_code       VARCHAR(30) NOT NULL,
    supplier_name       VARCHAR(180) NOT NULL,
    contact_person      VARCHAR(120),
    email               VARCHAR(180),
    phone               VARCHAR(40),
    tax_id              VARCHAR(60),
    address             VARCHAR(300),
    category            VARCHAR(80),
    payment_terms       VARCHAR(60) DEFAULT 'Net 30',
    rating              NUMERIC(3, 2) DEFAULT 4.50,
    portal_access_code  VARCHAR(64),
    portal_enabled      SMALLINT DEFAULT 1,
    status              VARCHAR(24) NOT NULL DEFAULT 'APPROVED',
    is_active           SMALLINT DEFAULT 1,
    created_by          INTEGER,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by          INTEGER,
    update_at           TIMESTAMP,
    company_no          SMALLINT NOT NULL DEFAULT 1,
    CONSTRAINT uq_vp_supplier_code UNIQUE (company_no, supplier_code)
);

CREATE TABLE IF NOT EXISTS vp_rfqs (
    rfq_no              SERIAL PRIMARY KEY,
    rfq_code            VARCHAR(40) NOT NULL,
    title               VARCHAR(200) NOT NULL,
    department_name     VARCHAR(120),
    description         TEXT,
    items_json          TEXT NOT NULL DEFAULT '[]',
    currency_code       VARCHAR(10) NOT NULL DEFAULT 'USD',
    estimated_budget    NUMERIC(14, 2) DEFAULT 0,
    closing_date        TIMESTAMP,
    status              VARCHAR(24) NOT NULL DEFAULT 'OPEN', -- OPEN | EVALUATING | AWARDED | CLOSED
    awarded_bid_no      INTEGER,
    awarded_po_no       INTEGER,
    is_active           SMALLINT DEFAULT 1,
    created_by          INTEGER,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by          INTEGER,
    update_at           TIMESTAMP,
    company_no          SMALLINT NOT NULL DEFAULT 1,
    CONSTRAINT uq_vp_rfq_code UNIQUE (company_no, rfq_code)
);

CREATE TABLE IF NOT EXISTS vp_rfq_bids (
    bid_no              SERIAL PRIMARY KEY,
    rfq_no              INTEGER NOT NULL REFERENCES vp_rfqs(rfq_no) ON DELETE CASCADE,
    supplier_no         INTEGER NOT NULL REFERENCES vp_suppliers(supplier_no) ON DELETE CASCADE,
    bid_code            VARCHAR(40) NOT NULL,
    quoted_total        NUMERIC(14, 2) NOT NULL DEFAULT 0,
    tax_amount          NUMERIC(14, 2) NOT NULL DEFAULT 0,
    discount_amount     NUMERIC(14, 2) NOT NULL DEFAULT 0,
    delivery_lead_days  INTEGER NOT NULL DEFAULT 7,
    warranty_terms      VARCHAR(120),
    validity_days       INTEGER DEFAULT 30,
    items_json          TEXT NOT NULL DEFAULT '[]',
    notes               TEXT,
    ai_score            NUMERIC(5, 2),
    status              VARCHAR(24) NOT NULL DEFAULT 'SUBMITTED', -- SUBMITTED | SHORTLISTED | AWARDED | REJECTED
    is_active           SMALLINT DEFAULT 1,
    created_by          INTEGER,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by          INTEGER,
    update_at           TIMESTAMP,
    company_no          SMALLINT NOT NULL DEFAULT 1
);

-- ----------------------------------------------------------------------------
-- 3. PURCHASE ORDERS, GOODS RECEIPTS & AI INVOICE OCR 3-WAY MATCHING
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS pr_purchase_orders (
    po_no               SERIAL PRIMARY KEY,
    po_code             VARCHAR(40) NOT NULL,
    supplier_no         INTEGER REFERENCES vp_suppliers(supplier_no) ON DELETE SET NULL,
    supplier_name       VARCHAR(180) NOT NULL,
    rfq_no              INTEGER REFERENCES vp_rfqs(rfq_no) ON DELETE SET NULL,
    currency_code       VARCHAR(10) NOT NULL DEFAULT 'USD',
    subtotal_amount     NUMERIC(14, 2) NOT NULL DEFAULT 0,
    tax_amount          NUMERIC(14, 2) NOT NULL DEFAULT 0,
    total_amount        NUMERIC(14, 2) NOT NULL DEFAULT 0,
    expected_delivery   TIMESTAMP,
    status              VARCHAR(24) NOT NULL DEFAULT 'VERIFIED', -- DRAFT | VERIFIED | RECEIVED | INVOICED | PAID
    notes               TEXT,
    is_active           SMALLINT DEFAULT 1,
    created_by          INTEGER,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by          INTEGER,
    update_at           TIMESTAMP,
    company_no          SMALLINT NOT NULL DEFAULT 1,
    CONSTRAINT uq_pr_po_code UNIQUE (company_no, po_code)
);

CREATE TABLE IF NOT EXISTS pr_po_lines (
    po_line_no          SERIAL PRIMARY KEY,
    po_no               INTEGER NOT NULL REFERENCES pr_purchase_orders(po_no) ON DELETE CASCADE,
    item_code           VARCHAR(40),
    item_name           VARCHAR(200) NOT NULL,
    uom_code            VARCHAR(20) DEFAULT 'PCS',
    ordered_qty         NUMERIC(12, 3) NOT NULL DEFAULT 0,
    unit_price          NUMERIC(14, 2) NOT NULL DEFAULT 0,
    line_total          NUMERIC(14, 2) NOT NULL DEFAULT 0,
    is_active           SMALLINT DEFAULT 1,
    created_by          INTEGER,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by          INTEGER,
    update_at           TIMESTAMP,
    company_no          SMALLINT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS mm_goods_receipts (
    grn_no              SERIAL PRIMARY KEY,
    grn_code            VARCHAR(40) NOT NULL,
    po_no               INTEGER NOT NULL REFERENCES pr_purchase_orders(po_no) ON DELETE CASCADE,
    challan_no          VARCHAR(60),
    store_name          VARCHAR(140) DEFAULT 'Central Warehouse',
    qa_status           VARCHAR(24) NOT NULL DEFAULT 'PASSED', -- PENDING | PASSED | PARTIAL | REJECTED
    received_at         TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_active           SMALLINT DEFAULT 1,
    created_by          INTEGER,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by          INTEGER,
    update_at           TIMESTAMP,
    company_no          SMALLINT NOT NULL DEFAULT 1,
    CONSTRAINT uq_mm_grn_code UNIQUE (company_no, grn_code)
);

CREATE TABLE IF NOT EXISTS mm_grn_lines (
    grn_line_no         SERIAL PRIMARY KEY,
    grn_no              INTEGER NOT NULL REFERENCES mm_goods_receipts(grn_no) ON DELETE CASCADE,
    po_line_no          INTEGER REFERENCES pr_po_lines(po_line_no) ON DELETE SET NULL,
    item_code           VARCHAR(40),
    item_name           VARCHAR(200) NOT NULL,
    received_qty        NUMERIC(12, 3) NOT NULL DEFAULT 0,
    qa_passed_qty       NUMERIC(12, 3) NOT NULL DEFAULT 0,
    qa_rejected_qty     NUMERIC(12, 3) NOT NULL DEFAULT 0,
    is_active           SMALLINT DEFAULT 1,
    created_by          INTEGER,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by          INTEGER,
    update_at           TIMESTAMP,
    company_no          SMALLINT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS ai_invoice_matches (
    match_no            SERIAL PRIMARY KEY,
    invoice_number      VARCHAR(80) NOT NULL,
    po_no               INTEGER REFERENCES pr_purchase_orders(po_no) ON DELETE SET NULL,
    grn_no              INTEGER REFERENCES mm_goods_receipts(grn_no) ON DELETE SET NULL,
    supplier_no         INTEGER REFERENCES vp_suppliers(supplier_no) ON DELETE SET NULL,
    supplier_name       VARCHAR(180),
    invoice_date        VARCHAR(40),
    currency_code       VARCHAR(10) NOT NULL DEFAULT 'USD',
    extracted_subtotal  NUMERIC(14, 2) NOT NULL DEFAULT 0,
    extracted_tax       NUMERIC(14, 2) NOT NULL DEFAULT 0,
    extracted_total     NUMERIC(14, 2) NOT NULL DEFAULT 0,
    po_total            NUMERIC(14, 2) NOT NULL DEFAULT 0,
    grn_total           NUMERIC(14, 2) NOT NULL DEFAULT 0,
    variance_amount     NUMERIC(14, 2) NOT NULL DEFAULT 0,
    variance_percent    NUMERIC(6, 2) NOT NULL DEFAULT 0,
    ocr_confidence      NUMERIC(5, 2) NOT NULL DEFAULT 0,
    ocr_engine          VARCHAR(40) NOT NULL DEFAULT 'smart-parser',
    source_filename     VARCHAR(255),
    match_status        VARCHAR(32) NOT NULL DEFAULT 'NEEDS_REVIEW', -- MATCHED | VARIANCE_WARNING | MISMATCH | APPROVED | DISPUTED
    approval_status     VARCHAR(24) NOT NULL DEFAULT 'PENDING', -- PENDING | APPROVED | DISPUTED
    approved_by         INTEGER,
    approved_at         TIMESTAMP,
    discrepancies_json  TEXT NOT NULL DEFAULT '[]',
    line_comparison_json TEXT NOT NULL DEFAULT '[]',
    raw_ocr_text        TEXT,
    notes               TEXT,
    is_active           SMALLINT DEFAULT 1,
    created_by          INTEGER,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by          INTEGER,
    update_at           TIMESTAMP,
    company_no          SMALLINT NOT NULL DEFAULT 1
);

-- ----------------------------------------------------------------------------
-- 4. OFFLINE-FIRST POS BACKEND SYNC
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS pos_shifts (
    shift_no            SERIAL PRIMARY KEY,
    client_shift_id     VARCHAR(80) NOT NULL,
    terminal_id         VARCHAR(40) NOT NULL,
    branch_name         VARCHAR(150) NOT NULL,
    cashier_name        VARCHAR(120) NOT NULL,
    opening_float       NUMERIC(14, 2) NOT NULL DEFAULT 0,
    closing_counted     NUMERIC(14, 2),
    status              VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    opened_at           TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    closed_at           TIMESTAMP,
    events_json         TEXT NOT NULL DEFAULT '[]',
    is_active           SMALLINT DEFAULT 1,
    created_by          INTEGER,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by          INTEGER,
    update_at           TIMESTAMP,
    company_no          SMALLINT NOT NULL DEFAULT 1,
    CONSTRAINT uq_pos_client_shift UNIQUE (company_no, client_shift_id)
);

CREATE TABLE IF NOT EXISTS pos_receipts (
    pos_receipt_no      SERIAL PRIMARY KEY,
    client_receipt_id   VARCHAR(80) NOT NULL,
    receipt_number      VARCHAR(60) NOT NULL,
    client_shift_id     VARCHAR(80),
    branch_id           VARCHAR(40),
    branch_name         VARCHAR(150),
    cashier_name        VARCHAR(120),
    customer_name       VARCHAR(150),
    channel             VARCHAR(32) DEFAULT 'IN_STORE',
    subtotal            NUMERIC(14, 2) NOT NULL DEFAULT 0,
    discount_total      NUMERIC(14, 2) NOT NULL DEFAULT 0,
    tax_total           NUMERIC(14, 2) NOT NULL DEFAULT 0,
    delivery_fee        NUMERIC(14, 2) NOT NULL DEFAULT 0,
    grand_total         NUMERIC(14, 2) NOT NULL DEFAULT 0,
    paid_total          NUMERIC(14, 2) NOT NULL DEFAULT 0,
    change_due          NUMERIC(14, 2) NOT NULL DEFAULT 0,
    status              VARCHAR(24) NOT NULL DEFAULT 'PAID',
    synced_from_offline SMALLINT NOT NULL DEFAULT 0,
    items_json          TEXT NOT NULL DEFAULT '[]',
    tenders_json        TEXT NOT NULL DEFAULT '[]',
    refunds_json        TEXT NOT NULL DEFAULT '[]',
    fulfillment_json    TEXT,
    issued_at           TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    synced_at           TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_active           SMALLINT DEFAULT 1,
    created_by          INTEGER,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by          INTEGER,
    update_at           TIMESTAMP,
    company_no          SMALLINT NOT NULL DEFAULT 1,
    CONSTRAINT uq_pos_client_receipt UNIQUE (company_no, client_receipt_id)
);

-- ----------------------------------------------------------------------------
-- 5. OMNICHANNEL CONNECTORS (PAYMENT / COURIER / E-COMMERCE) & WEBHOOKS
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS int_connectors (
    connector_no        SERIAL PRIMARY KEY,
    connector_key       VARCHAR(60) NOT NULL,
    name                VARCHAR(120) NOT NULL,
    category            VARCHAR(32) NOT NULL, -- PAYMENT | COURIER | ECOMMERCE | MESSAGING
    provider            VARCHAR(60) NOT NULL, -- sslcommerz | bkash | nagad | stripe | shopify | woocommerce | pathao | steadfast | redx
    environment         VARCHAR(20) NOT NULL DEFAULT 'sandbox',
    endpoint_url        VARCHAR(300),
    config_json         TEXT NOT NULL DEFAULT '{}',
    is_connected        SMALLINT NOT NULL DEFAULT 0,
    health_status       VARCHAR(24) NOT NULL DEFAULT 'IDLE', -- HEALTHY | DEGRADED | ERROR | IDLE
    last_sync_at        TIMESTAMP,
    total_synced_count  INTEGER NOT NULL DEFAULT 0,
    is_active           SMALLINT DEFAULT 1,
    created_by          INTEGER,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by          INTEGER,
    update_at           TIMESTAMP,
    company_no          SMALLINT NOT NULL DEFAULT 1,
    CONSTRAINT uq_int_connector_key UNIQUE (company_no, connector_key)
);

CREATE TABLE IF NOT EXISTS int_webhooks (
    webhook_no          SERIAL PRIMARY KEY,
    name                VARCHAR(120) NOT NULL,
    target_url          VARCHAR(400) NOT NULL,
    signing_secret      VARCHAR(128) NOT NULL,
    events_json         TEXT NOT NULL DEFAULT '[]',
    is_enabled          SMALLINT NOT NULL DEFAULT 1,
    last_status_code    INTEGER,
    last_triggered_at   TIMESTAMP,
    failure_count       INTEGER NOT NULL DEFAULT 0,
    is_active           SMALLINT DEFAULT 1,
    created_by          INTEGER,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by          INTEGER,
    update_at           TIMESTAMP,
    company_no          SMALLINT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS int_webhook_deliveries (
    delivery_no         SERIAL PRIMARY KEY,
    webhook_no          INTEGER NOT NULL REFERENCES int_webhooks(webhook_no) ON DELETE CASCADE,
    event_type          VARCHAR(64) NOT NULL,
    payload_json        TEXT NOT NULL,
    signature_header    VARCHAR(128),
    http_status         INTEGER,
    response_body       TEXT,
    delivery_status     VARCHAR(24) NOT NULL DEFAULT 'DELIVERED', -- DELIVERED | SIMULATED | FAILED
    latency_ms          INTEGER DEFAULT 0,
    is_active           SMALLINT DEFAULT 1,
    created_by          INTEGER,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by          INTEGER,
    update_at           TIMESTAMP,
    company_no          SMALLINT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS int_sync_transactions (
    sync_txn_no         SERIAL PRIMARY KEY,
    connector_no        INTEGER REFERENCES int_connectors(connector_no) ON DELETE SET NULL,
    category            VARCHAR(32) NOT NULL, -- PAYMENT | ECOMMERCE | COURIER
    provider            VARCHAR(60) NOT NULL,
    external_ref        VARCHAR(100) NOT NULL,
    customer_or_party   VARCHAR(180),
    channel_label       VARCHAR(80),
    amount              NUMERIC(14, 2) NOT NULL DEFAULT 0,
    currency_code       VARCHAR(10) NOT NULL DEFAULT 'BDT',
    status              VARCHAR(32) NOT NULL DEFAULT 'COMPLETED',
    tracking_code       VARCHAR(80),
    metadata_json       TEXT NOT NULL DEFAULT '{}',
    is_active           SMALLINT DEFAULT 1,
    created_by          INTEGER,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by          INTEGER,
    update_at           TIMESTAMP,
    company_no          SMALLINT NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_ai_copilot_sessions_user ON ai_copilot_sessions (company_no, user_no);
CREATE INDEX IF NOT EXISTS idx_ai_copilot_messages_session ON ai_copilot_messages (session_no, message_no);
CREATE INDEX IF NOT EXISTS idx_vp_rfqs_company_status ON vp_rfqs (company_no, status);
CREATE INDEX IF NOT EXISTS idx_pr_po_company_status ON pr_purchase_orders (company_no, status);
CREATE INDEX IF NOT EXISTS idx_ai_invoice_matches_company ON ai_invoice_matches (company_no, match_status);
CREATE INDEX IF NOT EXISTS idx_pos_receipts_company ON pos_receipts (company_no, issued_at);
CREATE INDEX IF NOT EXISTS idx_int_sync_txn_company ON int_sync_transactions (company_no, category, created_at);
