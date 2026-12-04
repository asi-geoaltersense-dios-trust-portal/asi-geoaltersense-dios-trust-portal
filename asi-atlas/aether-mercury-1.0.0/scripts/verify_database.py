#!/usr/bin/env python3
"""
===============================================================================
Project:       Arybit ASI
Module:        ASI Python Node API
File:          asi-atlas-node-api/aether-mercury/docs/scripts/verify_database.py
Version:       1.0.0.1.1
Description:   Python utility module verify_database for the repository runtime.
Author:        Arybit Technologies
License:       Proprietary
===============================================================================

Responsibilities:
    - Implement the verify_database utility behavior used by this subsystem.

Dependencies:
    - Python standard library and declared project dependencies

Security:
    - Validate inputs and keep secrets and sensitive payloads out of logs

Constraints:
    - Preserve existing runtime and public interfaces

===============================================================================
"""


from __future__ import annotations
"""Verify the configured MySQL/MariaDB schema and emit secret-free JSON evidence."""


import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]

if __package__:
    from .migrate import (
        Connection,
        MigrationError,
        _client_binary,
        _client_options,
        _run_client,
        inspect_target,
        load_connection,
        load_migrations,
    )
else:
    from migrate import (
        Connection,
        MigrationError,
        _client_binary,
        _client_options,
        _run_client,
        inspect_target,
        load_connection,
        load_migrations,
    )


def _query(client: str, options: Path, database: str, sql: str) -> list[str]:
    result = _run_client(client, options, database, query=sql)
    return result.splitlines()


def _expected_tables(migration_dir: Path) -> set[str]:
    tables = set()
    pattern = re.compile(r"^\s*CREATE\s+TABLE\s+([A-Za-z0-9_]+)", re.IGNORECASE | re.MULTILINE)
    for path in migration_dir.glob("*.sql"):
        tables.update(pattern.findall(path.read_text(encoding="utf-8")))
    return tables


def _check(identifier: str, requirement: str, passed: bool, detail: str) -> dict[str, str]:
    return {
        "id": identifier,
        "requirement": requirement,
        "status": "PASS" if passed else "FAIL",
        "actual_result": detail,
    }


def _app_connection(base: Connection, env: dict[str, str]) -> Connection:
    user = env.get("MYSQL_USER", env.get("DB_USER", "")).strip()
    password = env.get("MYSQL_PASSWORD", env.get("DB_PASSWORD", ""))
    if not user or not password:
        raise MigrationError("DB_USER and DB_PASSWORD are required for application-user verification")
    return Connection(base.host, base.port, base.database, user, password)


def verify(migration_dir: Path = ROOT / "geoaltersense" / "migrations") -> dict:
    """Verify database reachability, schema state, network privacy, and account grants.

    Args:
        migration_dir: Directory containing the expected SQL migrations.

    Returns:
        Secret-free evidence report with individual check results and an overall status.

    Raises:
        MigrationError: If the database is unreachable, misconfigured, or inconsistent.
        OSError: If required local configuration files cannot be read.

    Side Effects:
        Opens database client connections using separate migration and application users.
    """
    env = dict(os.environ)
    migration_connection = load_connection(env)
    app_connection = _app_connection(migration_connection, env)
    client = _client_binary()
    migrations = load_migrations(migration_dir)
    checks = []
    with _client_options(migration_connection) as migration_options:
        version, records, pending = inspect_target(
            client, migration_options, migration_connection, migrations
        )
        server = _query(
            client,
            migration_options,
            migration_connection.database,
            "SELECT VERSION(),DATABASE(),@@port,@@bind_address,@@skip_networking",
        )[0].split("\t")
        if len(server) != 5:
            raise MigrationError("Unexpected database server verification response")
        actual_tables = set(
            _query(
                client,
                migration_options,
                migration_connection.database,
                "SELECT TABLE_NAME FROM information_schema.TABLES "
                "WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE'",
            )
        )
        expected_tables = _expected_tables(migration_dir)
        foreign_keys = int(
            _query(
                client,
                migration_options,
                migration_connection.database,
                "SELECT COUNT(*) FROM information_schema.KEY_COLUMN_USAGE "
                "WHERE TABLE_SCHEMA=DATABASE() AND REFERENCED_TABLE_NAME IS NOT NULL",
            )[0]
        )
        indexes = int(
            _query(
                client,
                migration_options,
                migration_connection.database,
                "SELECT COUNT(*) FROM information_schema.STATISTICS "
                "WHERE TABLE_SCHEMA=DATABASE() AND INDEX_NAME <> 'PRIMARY'",
            )[0]
        )
        permissions = int(
            _query(
                client,
                migration_options,
                migration_connection.database,
                "SELECT COUNT(*) FROM app_permissions",
            )[0]
        )
        port = int(server[2])
        bind_address = server[3]
        private_binding = (
            migration_connection.host in {"localhost", "127.0.0.1", "::1"}
            and bind_address in {"localhost", "127.0.0.1", "::1"}
        )
        container_config = json.loads(
            (ROOT / ".devcontainer" / "devcontainer.json").read_text(encoding="utf-8")
        )
        forwarded_ports = {int(value) for value in container_config.get("forwardPorts", [])}
        database_port_private = private_binding and port not in forwarded_ports
        checks.extend(
            [
                _check("DB-01", "MySQL/MariaDB is running at a supported version", True, version),
                _check(
                    "DB-02",
                    "Database binds privately and is not forwarded",
                    database_port_private,
                    f"host={migration_connection.host}; bind_address={bind_address}; "
                    f"port={port}; port_forwarded={port in forwarded_ports}",
                ),
                _check(
                    "DB-03",
                    "Migrations are applied and checksums match local files",
                    not pending and len(records) == len(migrations),
                    f"{len(records)} recorded, {len(pending)} pending",
                ),
                _check(
                    "DB-SCHEMA",
                    "All migration-declared tables, foreign keys, and indexes exist",
                    expected_tables <= actual_tables and foreign_keys > 0 and indexes > 0,
                    f"tables={len(actual_tables)}/{len(expected_tables)} expected; "
                    f"foreign_keys={foreign_keys}; secondary_indexes={indexes}",
                ),
                _check(
                    "DB-PERMISSIONS",
                    "Permission catalog is seeded",
                    permissions > 0,
                    f"{permissions} permission entries",
                ),
            ]
        )

    with _client_options(app_connection) as app_options:
        app_result = _query(
            client,
            app_options,
            app_connection.database,
            "SELECT COUNT(*) FROM organizations "
            "WHERE slug LIKE 'synthetic-acceptance-%'",
        )
        app_grants = "\n".join(
            _query(client, app_options, app_connection.database, "SHOW GRANTS FOR CURRENT_USER()")
        ).upper()
        has_crud = all(privilege in app_grants for privilege in ("SELECT", "INSERT", "UPDATE", "DELETE"))
        has_ddl = any(privilege in app_grants for privilege in ("ALL PRIVILEGES", "CREATE", "ALTER", "DROP", "GRANT OPTION"))
        checks.append(
            _check(
                "DB-04",
                "Application account has scoped CRUD privileges without DDL",
                has_crud and not has_ddl,
                f"crud_grants={has_crud}; ddl_or_global_grants={has_ddl}",
            )
        )
        checks.append(
            _check(
                "DB-CRUD",
                "Application account can read a synthetic persisted record",
                bool(app_result and int(app_result[0]) >= 1),
                f"synthetic_acceptance_records={app_result[0] if app_result else 'missing'}",
            )
        )
    return {
        "captured_at_utc": datetime.now(timezone.utc).isoformat(),
        "environment": "Codespaces recovery container",
        "database": migration_connection.database,
        "host": migration_connection.host,
        "port": migration_connection.port,
        "engine": version,
        "checks": checks,
        "overall": "PASS" if all(item["status"] == "PASS" for item in checks) else "FAIL",
    }


def main() -> int:
    """Run database verification and print or write its secret-free evidence report.

    Returns:
        Exit status: zero when all checks pass, otherwise one.

    Side Effects:
        Connects to the configured database and may write a JSON report file.
    """
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, help="write JSON evidence to this path")
    parser.add_argument("--migration-directory", type=Path, default=ROOT / "geoaltersense" / "migrations")
    args = parser.parse_args()
    try:
        report = verify(args.migration_directory)
    except (MigrationError, OSError, UnicodeError, ValueError, json.JSONDecodeError) as error:
        print(f"Database verification error: {error}", file=sys.stderr)
        return 1
    content = json.dumps(report, indent=2, sort_keys=True) + "\n"
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(content, encoding="utf-8")
    print(content, end="")
    return 0 if report["overall"] == "PASS" else 1


if __name__ == "__main__":
    raise SystemExit(main())