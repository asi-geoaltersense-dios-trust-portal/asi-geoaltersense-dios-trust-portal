"""
===============================================================================
Project:       Arybit ASI
Module:        ASI Python Node API
File:          asi-atlas-node-api/aether-mercury/docs/scripts/tests/test_migrate.py
Version:       1.0.0.1.2
Description:   Python utility module test_migrate for the repository runtime.
Author:        Arybit Technologies
License:       Proprietary
===============================================================================

Responsibilities:
    - Implement the test_migrate utility behavior used by this subsystem.

Dependencies:
    - Python standard library and declared project dependencies

Security:
    - Validate inputs and keep secrets and sensitive payloads out of logs

Constraints:
    - Preserve existing runtime and public interfaces

===============================================================================
"""


from __future__ import annotations
"""Verify migration configuration, ordering, naming, and checksum validation.

File: asi-atlas-node-api/aether-mercury/docs/scripts/tests/test_migrate.py
Scenario:
    Exercise validation and file-based migration planning without a database connection.
"""


import hashlib
from pathlib import Path
import tempfile
import unittest

from scripts.migrate import (
    DEFAULT_MIGRATIONS,
    MigrationError,
    load_connection,
    load_migrations,
    validate_server_version,
)


class MigrationRunnerTests(unittest.TestCase):
    """Cover migration-runner validation without connecting to a database."""

    def test_connection_requires_a_migration_user_and_scoped_database(self):
        """Require a dedicated migration user and a safe database identifier."""
        config = {
            "DB_HOST": "127.0.0.1",
            "DB_PORT": "3306",
            "DB_NAME": "arybit_population_intelligence_lab",
            "DB_MIGRATOR_USER": "migration_user",
            "DB_MIGRATOR_PASSWORD": "private",
        }
        self.assertEqual(load_connection(config).database, config["DB_NAME"])
        config["DB_NAME"] = "lab;DROP DATABASE"
        with self.assertRaisesRegex(MigrationError, "DB_NAME"):
            load_connection(config)

    def test_connection_accepts_mysql_runtime_variable_names(self):
        """Load supported MYSQL_* environment variables into connection settings."""
        config = {
            "MYSQL_HOST": "db.internal",
            "MYSQL_PORT": "3307",
            "MYSQL_DATABASE": "arybit_lab",
            "MYSQL_MIGRATOR_USER": "migration_user",
            "MYSQL_MIGRATOR_PASSWORD": "private",
        }
        connection = load_connection(config)
        self.assertEqual(
            (connection.host, connection.port, connection.database, connection.user),
            ("db.internal", 3307, "arybit_lab", "migration_user"),
        )

    def test_supported_engine_versions_are_enforced(self):
        """Accept supported MySQL/MariaDB versions and reject older releases."""
        validate_server_version("8.0.16")
        validate_server_version("10.5.0-MariaDB")
        with self.assertRaisesRegex(MigrationError, "MySQL 8.0.16"):
            validate_server_version("8.0.15")
        with self.assertRaisesRegex(MigrationError, "MySQL 8.0.16"):
            validate_server_version("10.4.33-MariaDB")

    def test_default_migration_directory_uses_geoaltersense_scope(self):
        """Resolve the default migration directory and ensure it contains migrations."""
        expected = Path(__file__).resolve().parents[2] / "geoaltersense" / "migrations"
        self.assertEqual(DEFAULT_MIGRATIONS, expected)
        self.assertTrue(DEFAULT_MIGRATIONS.is_dir())
        self.assertGreater(len(load_migrations(DEFAULT_MIGRATIONS)), 0)

    def test_migrations_are_ordered_and_hashed_from_exact_file_bytes(self):
        """Sort migrations by sequence and checksum their original file bytes."""
        with tempfile.TemporaryDirectory() as temporary:
            directory = Path(temporary)
            (directory / "02_second.sql").write_bytes(b"SELECT 2;\n")
            (directory / "01_first.sql").write_bytes(b"SELECT 1;\n")
            migrations = load_migrations(directory)
        self.assertEqual([migration.name for migration in migrations], ["01_first", "02_second"])
        self.assertEqual(migrations[0].checksum, hashlib.sha256(b"SELECT 1;\n").hexdigest())

    def test_unexpected_sql_filename_fails_closed(self):
        """Reject SQL files that do not use the approved migration filename format."""
        with tempfile.TemporaryDirectory() as temporary:
            (Path(temporary) / "notes.sql").write_text("SELECT 1;", encoding="utf-8")
            with self.assertRaisesRegex(MigrationError, "Unexpected SQL migration filename"):
                load_migrations(Path(temporary))

    def test_migration_numbering_must_be_contiguous(self):
        """Reject migration sequences with missing numeric steps."""
        with tempfile.TemporaryDirectory() as temporary:
            directory = Path(temporary)
            (directory / "01_first.sql").write_text("SELECT 1;", encoding="utf-8")
            (directory / "03_third.sql").write_text("SELECT 3;", encoding="utf-8")
            with self.assertRaisesRegex(MigrationError, "contiguous"):
                load_migrations(directory)


if __name__ == "__main__":
    unittest.main()