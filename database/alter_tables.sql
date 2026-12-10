-- NovaERP PostgreSQL Migration Script
-- Renames core tables and primary key columns while preserving data,
-- sequences, primary/foreign key constraints, and indexes.

BEGIN;

-- 1. auth_otp_codes -> app_otp_codes (id -> otp_no)
ALTER TABLE auth_otp_codes RENAME TO app_otp_codes;
ALTER TABLE app_otp_codes RENAME COLUMN id TO otp_no;
ALTER SEQUENCE auth_otp_codes_id_seq RENAME TO app_otp_codes_otp_no_seq;
ALTER TABLE app_otp_codes RENAME CONSTRAINT auth_otp_codes_pkey TO app_otp_codes_pkey;
ALTER TABLE app_otp_codes RENAME CONSTRAINT auth_otp_codes_user_id_fkey TO app_otp_codes_user_id_fkey;
ALTER INDEX IF EXISTS ix_auth_otp_codes_id RENAME TO ix_app_otp_codes_otp_no;
ALTER INDEX IF EXISTS ix_auth_otp_codes_session_token RENAME TO ix_app_otp_codes_session_token;
ALTER INDEX IF EXISTS ix_auth_otp_codes_user_id RENAME TO ix_app_otp_codes_user_id;

-- 2. user_trusted_devices -> app_trusted_devices (id -> device_no)
ALTER TABLE user_trusted_devices RENAME TO app_trusted_devices;
ALTER TABLE app_trusted_devices RENAME COLUMN id TO device_no;
ALTER SEQUENCE user_trusted_devices_id_seq RENAME TO app_trusted_devices_device_no_seq;
ALTER TABLE app_trusted_devices RENAME CONSTRAINT user_trusted_devices_pkey TO app_trusted_devices_pkey;
ALTER TABLE app_trusted_devices RENAME CONSTRAINT user_trusted_devices_user_id_fkey TO app_trusted_devices_user_id_fkey;
ALTER INDEX IF EXISTS ix_user_trusted_devices_id RENAME TO ix_app_trusted_devices_device_no;
ALTER INDEX IF EXISTS ix_user_trusted_devices_device_fingerprint RENAME TO ix_app_trusted_devices_device_fingerprint;
ALTER INDEX IF EXISTS ix_user_trusted_devices_user_id RENAME TO ix_app_trusted_devices_user_id;

-- 3. users -> app_users (id -> user_no)
ALTER TABLE users RENAME TO app_users;
ALTER TABLE app_users RENAME COLUMN id TO user_no;
ALTER SEQUENCE users_id_seq RENAME TO app_users_user_no_seq;
ALTER TABLE app_users RENAME CONSTRAINT users_pkey TO app_users_pkey;
ALTER INDEX IF EXISTS ix_users_id RENAME TO ix_app_users_user_no;
ALTER INDEX IF EXISTS ix_users_email RENAME TO ix_app_users_email;

-- 4. companies -> sc_companyinfo (id -> company_id)
ALTER TABLE companies RENAME TO sc_companyinfo;
ALTER TABLE sc_companyinfo RENAME COLUMN id TO company_id;
ALTER SEQUENCE companies_id_seq RENAME TO sc_companyinfo_company_id_seq;
ALTER TABLE sc_companyinfo RENAME CONSTRAINT companies_pkey TO sc_companyinfo_pkey;
ALTER INDEX IF EXISTS ix_companies_id RENAME TO ix_sc_companyinfo_company_id;
ALTER INDEX IF EXISTS ix_companies_company_code RENAME TO ix_sc_companyinfo_company_code;

COMMIT;
