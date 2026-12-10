import psycopg2
from app.core.config import settings
from app.core.database import Base, engine, SessionLocal
from app.core.security import hash_password
from app.models import Company, User


def ensure_database_exists():
    if settings.uses_external_database_url:
        print("[DB] Managed DATABASE_URL detected (e.g. Neon); skipping CREATE DATABASE.")
        return

    conn = psycopg2.connect(
        host=settings.DB_HOST,
        port=settings.DB_PORT,
        dbname="postgres",
        user=settings.DB_USER,
        password=settings.DB_PASSWORD,
    )
    conn.autocommit = True
    cur = conn.cursor()
    cur.execute("SELECT 1 FROM pg_database WHERE datname = %s", (settings.DB_NAME,))
    exists = cur.fetchone()
    if not exists:
        cur.execute(f'CREATE DATABASE "{settings.DB_NAME}"')
        print(f"[DB] Created database '{settings.DB_NAME}'.")
    else:
        print(f"[DB] Database '{settings.DB_NAME}' already exists.")
    cur.close()
    conn.close()


def create_tables():
    Base.metadata.create_all(bind=engine)
    print("[DB] Core auth/company tables verified/created.")


def seed_initial_data():
    db = SessionLocal()
    try:
        company = db.query(Company).filter(Company.company_code == "NOVA-01").first()
        if not company:
            company = Company(
                company_code="NOVA-01",
                company_name="NovaERP Global Industries",
                email="info@novaerp.com",
                phone="+880-1700-000001",
                address="Gulshan Avenue, Dhaka 1212",
                currency_code="USD",
                company_no=1,
            )
            db.add(company)
            db.flush()

        admin = db.query(User).filter(User.email == "admin@novaerp.com").first()
        if not admin:
            admin = User(
                full_name="System Administrator",
                email="admin@novaerp.com",
                phone="+880-1711-000100",
                password_hash=hash_password("Admin@123"),
                role="admin",
                created_by=1,
                company_no=1,
            )
            db.add(admin)
            print("[SEED] Created admin user: admin@novaerp.com / Admin@123")

        db.commit()
        print("[SEED] Initial NovaERP setup complete.")
    finally:
        db.close()


if __name__ == "__main__":
    ensure_database_exists()
    create_tables()
    seed_initial_data()
