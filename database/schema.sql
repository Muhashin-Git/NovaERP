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
