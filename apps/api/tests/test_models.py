from sqlalchemy import create_engine, inspect

from app.models import Base


def test_database_tables_can_be_created():
    engine = create_engine("sqlite+pysqlite:///:memory:")

    Base.metadata.create_all(engine)

    tables = set(inspect(engine).get_table_names())

    assert {
        "users",
        "resumes",
        "resume_versions",
        "tailoring_sessions",
    }.issubset(tables)

    engine.dispose()
