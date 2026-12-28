-- NovaERP PostgreSQL Reference Schema
-- Every table uses an auto-generated INTEGER primary key (SERIAL)
-- and the 6 mandatory audit/company columns:
--   is_active   smallint  default 1,
--   created_by  integer,
--   created_at  timestamp default current_timestamp,
--   updated_by  integer,
--   update_at   timestamp,
--   company_no  smallint  not null default 1

CREATE TABLE IF NOT EXISTS sc_companyinfo (
    company_id      SERIAL PRIMARY KEY,
    company_code    VARCHAR(30) UNIQUE NOT NULL,
    company_name    VARCHAR(150) NOT NULL,
    email           VARCHAR(150),
    phone           VARCHAR(40),
    address         VARCHAR(300),
    currency_code   VARCHAR(10) NOT NULL DEFAULT 'USD',
    is_active       SMALLINT DEFAULT 1,
    created_by      INTEGER,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by      INTEGER,
    update_at       TIMESTAMP,
    company_no      SMALLINT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS app_users (
    user_no         SERIAL PRIMARY KEY,
    full_name       VARCHAR(150) NOT NULL,
    email           VARCHAR(180) UNIQUE NOT NULL,
    phone           VARCHAR(40),
    password_hash   VARCHAR(255) NOT NULL,
    role            VARCHAR(40) NOT NULL DEFAULT 'admin',
    avatar_url      VARCHAR(300),
    last_login_at   TIMESTAMP,
    is_active       SMALLINT DEFAULT 1,
    created_by      INTEGER,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by      INTEGER,
    update_at       TIMESTAMP,
    company_no      SMALLINT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS app_trusted_devices (
    device_no           SERIAL PRIMARY KEY,
    user_id             INTEGER NOT NULL REFERENCES app_users(user_no) ON DELETE CASCADE,
    device_fingerprint  VARCHAR(255) NOT NULL,
    device_name         VARCHAR(180) NOT NULL DEFAULT 'Unknown Device',
    browser             VARCHAR(120),
    os                  VARCHAR(120),
    ip_address          VARCHAR(64),
    user_agent          VARCHAR(500),
    is_trusted          SMALLINT NOT NULL DEFAULT 1,
    trusted_at          TIMESTAMP,
    last_login_at       TIMESTAMP,
    is_active           SMALLINT DEFAULT 1,
    created_by          INTEGER,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by          INTEGER,
    update_at           TIMESTAMP,
    company_no          SMALLINT NOT NULL DEFAULT 1,
    CONSTRAINT uq_user_device_fingerprint UNIQUE (user_id, device_fingerprint)
);

CREATE TABLE IF NOT EXISTS app_otp_codes (
    otp_no              SERIAL PRIMARY KEY,
    user_id             INTEGER NOT NULL REFERENCES app_users(user_no) ON DELETE CASCADE,
    session_token       VARCHAR(128) UNIQUE NOT NULL,
    email               VARCHAR(180) NOT NULL,
    otp_hash            VARCHAR(128) NOT NULL,
    otp_salt            VARCHAR(64) NOT NULL,
    purpose             VARCHAR(40) NOT NULL DEFAULT 'DEVICE_LOGIN',
    device_fingerprint  VARCHAR(255) NOT NULL,
    device_name         VARCHAR(180),
    browser             VARCHAR(120),
    os                  VARCHAR(120),
    ip_address          VARCHAR(64),
    attempts            SMALLINT NOT NULL DEFAULT 0,
    max_attempts        SMALLINT NOT NULL DEFAULT 5,
    is_used             SMALLINT NOT NULL DEFAULT 0,
    expires_at          TIMESTAMP NOT NULL,
    verified_at         TIMESTAMP,
    is_active           SMALLINT DEFAULT 1,
    created_by          INTEGER,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by          INTEGER,
    update_at           TIMESTAMP,
    company_no          SMALLINT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS mm_iteminfo (
    item_no             SERIAL PRIMARY KEY,
    ud_item_no          VARCHAR(30) NOT NULL,
    item_name           VARCHAR(200),
    description         VARCHAR(1000),
    parent_item_no      INTEGER,
    reorder_level       INTEGER,
    is_expireable       SMALLINT DEFAULT 1,
    is_batch_required   SMALLINT DEFAULT 1,
    identify_type       VARCHAR(1) DEFAULT 'G',
    uom_no              INTEGER,
    method_no           INTEGER,
    generic_no          INTEGER,
    product_type_no     INTEGER,
    is_replaceable      SMALLINT DEFAULT 1,
    group_no            INTEGER,
    manufacturer_no     INTEGER,
    is_item             INTEGER,
    item_type_no        INTEGER,
    price               NUMERIC(12, 2),
    mrp                 NUMERIC(12, 2),
    is_active           SMALLINT DEFAULT 1,
    created_by          INTEGER,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by          INTEGER,
    update_at           TIMESTAMP,
    company_no          SMALLINT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS mm_uominfo (
    uom_no              SERIAL PRIMARY KEY,
    uom_code            VARCHAR(10),
    uom_name            VARCHAR(100),
    description         VARCHAR(500),
    is_fraction         CHAR(1) DEFAULT 'N',
    is_active           SMALLINT DEFAULT 1,
    created_by          INTEGER,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by          INTEGER,
    update_at           TIMESTAMP,
    company_no          SMALLINT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS mm_itemgroup (
    group_no            SERIAL PRIMARY KEY,
    group_name          VARCHAR(100),
    description         VARCHAR(500),
    is_active           SMALLINT DEFAULT 1,
    created_by          INTEGER,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by          INTEGER,
    update_at           TIMESTAMP,
    company_no          SMALLINT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS mm_itemtype (
    type_no             INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    type_name           VARCHAR(100),
    description         VARCHAR(1000),
    is_active           SMALLINT DEFAULT 1,
    created_by          INTEGER,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by          INTEGER,
    update_at           TIMESTAMP,
    company_no          SMALLINT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS mm_returntype (
    rettype_no          INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    rettype_name        VARCHAR(20),
    description         VARCHAR(500),
    is_active           SMALLINT DEFAULT 1,
    created_by          INTEGER,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by          INTEGER,
    update_at           TIMESTAMP,
    company_no          SMALLINT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS hr_deptinfo (
    dept_no             INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    ud_dept_no          VARCHAR(24),
    dept_name           VARCHAR(150) NOT NULL,
    parent_dept_no      INTEGER,
    effective_date      DATE,
    dept_type           VARCHAR(20),
    dept_location       VARCHAR(200),
    dept_manager        VARCHAR(75),
    dept_phone_no       VARCHAR(20),
    allow_issue         SMALLINT DEFAULT 1,
    allow_receive       SMALLINT DEFAULT 1,
    allow_pr            SMALLINT DEFAULT 1,
    allow_po            SMALLINT DEFAULT 1,
    allow_gr            SMALLINT DEFAULT 1,
    description         VARCHAR(500),
    is_active           SMALLINT DEFAULT 1,
    created_by          INTEGER,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by          INTEGER,
    update_at           TIMESTAMP,
    company_no          SMALLINT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS hr_empworkingdept (
    workindept_no       INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    emp_no              INTEGER NOT NULL,
    dept_no             INTEGER NOT NULL,
    is_active           SMALLINT DEFAULT 1,
    created_by          INTEGER,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by          INTEGER,
    update_at           TIMESTAMP,
    company_no          SMALLINT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS chat_rooms (
    room_no             INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    room_key            VARCHAR(80) NOT NULL,
    name                VARCHAR(120) NOT NULL,
    description         VARCHAR(300),
    topic               VARCHAR(240),
    room_type           VARCHAR(20) NOT NULL DEFAULT 'channel',
    is_private          SMALLINT NOT NULL DEFAULT 0,
    last_message_at     TIMESTAMP,
    is_active           SMALLINT DEFAULT 1,
    created_by          INTEGER,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by          INTEGER,
    update_at           TIMESTAMP,
    company_no          SMALLINT NOT NULL DEFAULT 1,
    CONSTRAINT uq_chat_room_company_key UNIQUE (company_no, room_key)
);

CREATE TABLE IF NOT EXISTS chat_room_members (
    member_no             INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    room_no               INTEGER NOT NULL REFERENCES chat_rooms(room_no) ON DELETE CASCADE,
    user_no               INTEGER NOT NULL REFERENCES app_users(user_no) ON DELETE CASCADE,
    member_role           VARCHAR(20) NOT NULL DEFAULT 'member',
    last_read_message_no  INTEGER,
    is_muted              SMALLINT NOT NULL DEFAULT 0,
    joined_at             TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_active             SMALLINT DEFAULT 1,
    created_by            INTEGER,
    created_at            TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by            INTEGER,
    update_at             TIMESTAMP,
    company_no            SMALLINT NOT NULL DEFAULT 1,
    CONSTRAINT uq_chat_room_member_user UNIQUE (room_no, user_no)
);

CREATE TABLE IF NOT EXISTS chat_messages (
    message_no            INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    room_no               INTEGER NOT NULL REFERENCES chat_rooms(room_no) ON DELETE CASCADE,
    sender_user_no        INTEGER NOT NULL REFERENCES app_users(user_no) ON DELETE CASCADE,
    body                  TEXT NOT NULL,
    message_type          VARCHAR(24) NOT NULL DEFAULT 'text',
    reply_to_message_no   INTEGER REFERENCES chat_messages(message_no) ON DELETE SET NULL,
    is_pinned             SMALLINT NOT NULL DEFAULT 0,
    is_edited             SMALLINT NOT NULL DEFAULT 0,
    edited_at             TIMESTAMP,
    is_deleted            SMALLINT NOT NULL DEFAULT 0,
    attachments_json      TEXT,
    reactions_json        TEXT,
    mentions_json         TEXT,
    metadata_json         TEXT,
    is_active             SMALLINT DEFAULT 1,
    created_by            INTEGER,
    created_at            TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by            INTEGER,
    update_at             TIMESTAMP,
    company_no            SMALLINT NOT NULL DEFAULT 1
);
