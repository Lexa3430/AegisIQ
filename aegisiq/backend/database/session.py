from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import Session, sessionmaker

from config.settings import get_settings
from database.models import Base


settings = get_settings()
connect_args = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
engine = create_engine(settings.database_url, connect_args=connect_args)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


def _migrate_transactions_columns() -> None:
    inspector = inspect(engine)
    if "transactions" not in inspector.get_table_names():
        return
    existing = {column["name"] for column in inspector.get_columns("transactions")}
    with engine.begin() as conn:
        if "from_wallet" not in existing:
            conn.execute(text("ALTER TABLE transactions ADD COLUMN from_wallet VARCHAR(42) DEFAULT ''"))
        if "direction" not in existing:
            conn.execute(text("ALTER TABLE transactions ADD COLUMN direction VARCHAR(8) DEFAULT 'in'"))


def init_db() -> None:
    Base.metadata.create_all(bind=engine)
    _migrate_transactions_columns()


def get_db():
    db: Session = SessionLocal()
    try:
        yield db
    finally:
        db.close()
