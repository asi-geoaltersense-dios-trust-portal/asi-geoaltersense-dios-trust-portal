#!/usr/bin/env python3
"""
===============================================================================
Project:       Arybit ASI
Module:        ASI Python Node API
File:          asi-atlas-node-api/aether-mercury/docs/scripts/migrate.py
Version:       1.0.0.1.1
Description:   Python utility module migrate for the repository runtime.
Author:        Arybit Technologies
License:       Proprietary
===============================================================================

Responsibilities:
    - Implement the migrate utility behavior used by this subsystem.

Dependencies:
    - Python standard library and declared project dependencies

Security:
    - Validate inputs and keep secrets and sensitive payloads out of logs

Constraints:
    - Preserve existing runtime and public interfaces

===============================================================================
"""


from __future__ import annotations
"""Plan or apply ordered MySQL/MariaDB migrations with checksum tracking."""


import argparse
from contextlib import contextmanager
from dataclasses import dataclass
import hashlib
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
from typing import Iterator


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_MIGRATIONS = ROOT / "geoaltersense" / "migrations"
MIGRATION_FILE = re.compile(r"^(?P<name>\d{2}_[a-z0-9_]+)\.sql$")
VERSION_MARKER = re.compile(r"(?:VERSION:\s*|\|\s*v)(\d+\.\d+\.\d+)")
IDENTIFIER = re.compile(r"^[A-Za-z0-9_]+$")


class MigrationError(RuntimeError):
    """Represent invalid migration configuration or a failed migration operation."""

    pass


@dataclass(frozen=True)
class Connection:
    """Store database connection parameters for the migration client.

    The password is kept in memory and must not be included in logs or reports.
    """

    host: str
    port: int
    database: str
    user: str
    password: str


@dataclass(frozen=True)
class Migration:
    """Represent a validated SQL migration and its content checksum."""

    name: str
    version: str
    checksum: str
    description: str
    path: Path


def load_connection(env: dict[str, str] | None = None) -> Connection:
    """Load and validate migration-user connection settings.

    Args:
        env: Environment-variable mapping; defaults to the process environment.

    Returns:
        Validated host, port, database, user, and password settings.

    Raises:
        MigrationError: If required credentials or connection values are invalid.
    """
    env = os.environ if env is None else env
    host = env.get("MYSQL_HOST", env.get("DB_HOST", "127.0.0.1")).strip()
    database = env.get("MYSQL_DATABASE", env.get("DB_NAME", "")).strip()
    user = env.get(
        "MYSQL_MIGRATOR_USER",
        env.get("DB_MIGRATOR_USER", env.get("DB_USER", "")),
    ).strip()
    password = env.get(
        "MYSQL_MIGRATOR_PASSWORD",
        env.get("DB_MIGRATOR_PASSWORD", env.get("DB_PASSWORD", "")),
    )
    try:
        port = int(env.get("MYSQL_PORT", env.get("DB_PORT", "3306")))
    except ValueError as exc:
        raise MigrationError("DB_PORT must be an integer") from exc
    if not host or any(ord(char) < 32 for char in host):
        raise MigrationError("DB_HOST must be a non-empty hostname or IP address")
    if not IDENTIFIER.fullmatch(database):
        raise MigrationError("DB_NAME must contain only letters, digits, or underscores")
    if not IDENTIFIER.fullmatch(user):
        raise MigrationError("DB_MIGRATOR_USER must contain only letters, digits, or underscores")
    if not password or any(char in password for char in "\r\n"):
        raise MigrationError("A single-line migration database password is required")
    if not 1 <= port <= 65535:
        raise MigrationError("DB_PORT must be between 1 and 65535")
    return Connection(host, port, database, user, password)


def load_migrations(directory: Path = DEFAULT_MIGRATIONS) -> list[Migration]:
    """Load ordered SQL migrations and compute checksums from their exact bytes.

    Args:
        directory: Directory containing numbered SQL migration files.

    Returns:
        Validated migrations in filename order.

    Raises:
        MigrationError: If the directory, filenames, numbering, or file contents are invalid.
        UnicodeError: If a migration is not valid UTF-8.
    """
    if not directory.is_dir():
        raise MigrationError(f"Migration directory does not exist: {directory}")
    migrations = []
    seen_names: set[str] = set()
    for path in sorted(directory.glob("*.sql")):
        match = MIGRATION_FILE.fullmatch(path.name)
        if not match:
            raise MigrationError(f"Unexpected SQL migration filename: {path.name}")
        name = match.group("name")
        if name in seen_names:
            raise MigrationError(f"Duplicate migration name: {name}")
        seen_names.add(name)
        content = path.read_bytes()
        text = content.decode("utf-8")
        first_comment = next(
            (line.strip().lstrip("- ").strip() for line in text.splitlines() if line.strip()),
            path.name,
        )
        version_match = VERSION_MARKER.search(text[:2048])
        version = version_match.group(1) if version_match else "optional"
        migrations.append(
            Migration(
                name=name,
                version=version,
                checksum=hashlib.sha256(content).hexdigest(),
                description=first_comment[:500],
                path=path,
            )
        )
    if not migrations:
        raise MigrationError(f"No SQL migrations found in {directory}")
    sequence = [int(migration.name[:2]) for migration in migrations]
    if sequence != list(range(sequence[0], sequence[0] + len(sequence))):
        raise MigrationError("Migration numbering must be contiguous")
    return migrations


def validate_server_version(version: str) -> None:
    """Require a supported MySQL or MariaDB server version.

    Args:
        version: Version string returned by the database server.

    Raises:
        MigrationError: If the version is malformed or older than the supported minimum.
    """
    match = re.match(r"(\d+)\.(\d+)\.(\d+)", version)
    if not match:
        raise MigrationError("Could not identify MySQL/MariaDB server version")
    parts = tuple(int(value) for value in match.groups())
    if "mariadb" in version.casefold():
        supported = parts >= (10, 5, 0)
    else:
        supported = parts >= (8, 0, 16)
    if not supported:
        raise MigrationError("Database server must be MySQL 8.0.16+ or MariaDB 10.5+")


def _client_binary() -> str:
    configured = os.environ.get("MARIADB_CLIENT", "").strip()
    candidates = [configured] if configured else ["mariadb", "mysql"]
    for candidate in candidates:
        if candidate and shutil.which(candidate):
            return candidate
    raise MigrationError("The MariaDB or MySQL command-line client is required")


def _option_value(value: str) -> str:
    return '"' + value.replace("\\", "\\\\").replace('"', '\\"') + '"'


@contextmanager
def _client_options(connection: Connection) -> Iterator[Path]:
    descriptor, filename = tempfile.mkstemp(prefix="arybit-migrate-", suffix=".cnf")
    path = Path(filename)
    try:
        os.fchmod(descriptor, 0o600)
        with os.fdopen(descriptor, "w", encoding="utf-8") as stream:
            stream.write(
                "[client]\n"
                f"host={_option_value(connection.host)}\n"
                f"port={connection.port}\n"
                f"user={_option_value(connection.user)}\n"
                f"password={_option_value(connection.password)}\n"
                "protocol=tcp\n"
                "default-character-set=utf8mb4\n"
            )
        yield path
    finally:
        path.unlink(missing_ok=True)


def _run_client(
    client: str,
    options: Path,
    database: str,
    *,
    query: str | None = None,
    script: str | None = None,
) -> str:
    args = [
        client,
        f"--defaults-extra-file={options}",
        "--batch",
        "--raw",
        "--skip-column-names",
        f"--database={database}",
    ]
    if query is not None:
        args.append(f"--execute={query}")
    result = subprocess.run(
        args,
        input=script,
        text=True,
        capture_output=True,
        check=False,
    )
    if result.returncode:
        detail = result.stderr.strip().splitlines()
        reason = detail[-1] if detail else f"client exited with status {result.returncode}"
        raise MigrationError(f"MySQL/MariaDB command failed: {reason}")
    return result.stdout.strip()


def _existing_migrations(client: str, options: Path, database: str) -> dict[tuple[str, str], str]:
    tables = set(
        _run_client(
            client,
            options,
            database,
            query=(
                "SELECT TABLE_NAME FROM information_schema.TABLES "
                "WHERE TABLE_SCHEMA=DATABASE()"
            ),
        ).splitlines()
    )
    if "schema_migrations" not in tables:
        if tables:
            raise MigrationError(
                "Target database is not empty but has no schema_migrations table; "
                "refusing to apply migrations to an unknown schema"
            )
        return {}
    rows = _run_client(
        client,
        options,
        database,
        query=(
            "SELECT module_name,module_version,checksum_sha256 "
            "FROM schema_migrations ORDER BY id"
        ),
    )
    records: dict[tuple[str, str], str] = {}
    for line in rows.splitlines():
        fields = line.split("\t")
        if len(fields) != 3:
            raise MigrationError("Unexpected schema_migrations query result")
        key = (fields[0], fields[1])
        if key in records:
            raise MigrationError(f"Duplicate migration registry entry: {key[0]} {key[1]}")
        records[key] = fields[2]
    return records


def _sql_string(value: str) -> str:
    return "'" + value.replace("\\", "\\\\").replace("'", "''") + "'"


def inspect_target(
    client: str,
    options: Path,
    connection: Connection,
    migrations: list[Migration],
) -> tuple[str, dict[tuple[str, str], str], list[Migration]]:
    """Verify target database identity, migration checksums, and pending work.

    Args:
        client: MySQL/MariaDB client executable.
        options: Temporary client option file containing credentials.
        connection: Validated database connection settings.
        migrations: Local migrations to compare with the database registry.

    Returns:
        Server version, applied migration checksums, and pending migrations.

    Raises:
        MigrationError: If the database identity, server version, or checksums are invalid.
    """
    response = _run_client(
        client,
        options,
        connection.database,
        query="SELECT VERSION(),DATABASE()",
    )
    fields = response.split("\t")
    if len(fields) != 2 or fields[1] != connection.database:
        raise MigrationError("Connected database does not match DB_NAME")
    version = fields[0]
    validate_server_version(version)
    records = _existing_migrations(client, options, connection.database)
    local_keys = {(migration.name, migration.version) for migration in migrations}
    unknown = records.keys() - local_keys
    if unknown:
        names = ", ".join(f"{name} {module_version}" for name, module_version in sorted(unknown))
        raise MigrationError(f"Database contains migrations missing from the local directory: {names}")
    pending = []
    for migration in migrations:
        key = (migration.name, migration.version)
        recorded = records.get(key)
        if recorded is None:
            pending.append(migration)
        elif recorded != migration.checksum:
            raise MigrationError(
                f"Checksum drift for {migration.name} {migration.version}; "
                "refusing to continue"
            )
    return version, records, pending


def apply_migrations(
    client: str,
    options: Path,
    connection: Connection,
    migrations: list[Migration],
    pending: list[Migration],
) -> None:
    """Apply pending migrations and record each successful checksum.

    Args:
        client: MySQL/MariaDB client executable.
        options: Temporary client option file containing credentials.
        connection: Validated database connection settings.
        migrations: Complete local migration set.
        pending: Migrations selected by ``inspect_target`` for application.

    Raises:
        MigrationError: If a migration or its registry update fails.

    Side Effects:
        Executes SQL against the target database and writes migration registry rows.
    """
    for migration in pending:
        try:
            _run_client(
                client,
                options,
                connection.database,
                script=migration.path.read_text(encoding="utf-8"),
            )
        except (OSError, UnicodeError, MigrationError) as exc:
            raise MigrationError(
                f"{migration.name} failed. DDL may have auto-committed; "
                f"stop and inspect the schema before retrying: {exc}"
            ) from exc
        record = (
            "INSERT INTO schema_migrations "
            "(module_name,module_version,checksum_sha256,description,applied_by,execution_context) "
            f"VALUES ({_sql_string(migration.name)},{_sql_string(migration.version)},"
            f"{_sql_string(migration.checksum)},{_sql_string(migration.description)},"
            "CURRENT_USER(),'scripts/migrate.py')"
        )
        _run_client(client, options, connection.database, query=record)
        print(f"APPLIED {migration.name} {migration.version}")


def main() -> int:
    """Inspect migration state and optionally apply and verify pending migrations.

    Returns:
        Exit status: zero when inspection or application succeeds, nonzero on failure.

    Security:
        Uses a restricted migration account and temporary mode-0600 client credentials.
    """
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--apply", action="store_true", help="apply pending migrations")
    mode.add_argument("--plan", action="store_true", help="only inspect and print the migration plan")
    parser.add_argument("--directory", type=Path, default=DEFAULT_MIGRATIONS)
    args = parser.parse_args()
    try:
        connection = load_connection()
        migrations = load_migrations(args.directory)
        client = _client_binary()
        with _client_options(connection) as options:
            version, records, pending = inspect_target(client, options, connection, migrations)
            print(f"Database: {connection.database} on {connection.host}:{connection.port}")
            print(f"Engine: {version}")
            for migration in migrations:
                status = (
                    "APPLIED"
                    if (migration.name, migration.version) in records
                    else "PENDING"
                )
                print(f"{status} {migration.name} {migration.version} {migration.checksum}")
            if not args.apply:
                return 0
            apply_migrations(client, options, connection, migrations, pending)
            version, records, pending = inspect_target(client, options, connection, migrations)
            if pending:
                raise MigrationError("Post-migration verification found pending migrations")
            print(f"VERIFIED {len(migrations)} migrations on {version}")
            return 0
    except (MigrationError, OSError, UnicodeError, ValueError) as error:
        print(f"Migration error: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())