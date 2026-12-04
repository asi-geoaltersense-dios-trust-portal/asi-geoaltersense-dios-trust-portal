#!/usr/bin/env python3
"""
===============================================================================
Project:       Arybit ASI
Module:        ASI Python Node API
File:          asi-atlas-node-api/aether-mercury/docs/scripts/dev_runtime.py
Version:       1.0.0.1.2
Description:   Python utility module dev_runtime for the repository runtime.
Author:        Arybit Technologies
License:       Proprietary
===============================================================================

Responsibilities:
    - Implement the dev_runtime utility behavior used by this subsystem.

Dependencies:
    - Python standard library and declared project dependencies

Security:
    - Validate inputs and keep secrets and sensitive payloads out of logs

Constraints:
    - Preserve existing runtime and public interfaces

===============================================================================
"""


from __future__ import annotations
"""Discover private service URLs and public Codespaces frontend URLs."""


import argparse
import json
import os
import re
import sys
import tempfile
from pathlib import Path
from urllib.parse import urlsplit


ROOT = Path(__file__).resolve().parents[1]
REGISTRY_PATH = ROOT / "config" / "dev-services.json"
PORT_OVERRIDE_NAMES = {
    "web_ui": ("ARYBIT_WEB_UI_PORT", "ARYBIT_UI_PORT"),
    "geospatial_api": ("ARYBIT_GEOSPATIAL_API_PORT", "ARYBIT_GEOSPATIAL_PORT"),
    "geoaltersense_gateway": (
        "ARYBIT_GEOALTERSENSE_GATEWAY_PORT",
        "ARYBIT_GEOALTERSENSE_GATEWAY_PORT",
    ),
    "core_gateway": ("ARYBIT_CORE_GATEWAY_PORT", "ARYBIT_CORE_GATEWAY_PORT"),
}
URL_OVERRIDE_NAMES = {
    "web_ui": ("ARYBIT_WEB_UI_URL", "ARYBIT_UI_URL"),
    "geospatial_api": ("ARYBIT_GEOSPATIAL_API_URL", "ARYBIT_GEOSPATIAL_URL"),
    "geoaltersense_gateway": (
        "ARYBIT_GEOALTERSENSE_GATEWAY_URL",
        "ARYBIT_GEOALTERSENSE_URL",
    ),
    "core_gateway": ("ARYBIT_CORE_GATEWAY_URL", "ARYBIT_CORE_URL"),
}
BROWSER_PROXY_PATHS = {
    "web_ui": "",
    "geospatial_api": "/api/geospatial",
    "geoaltersense_gateway": "/api/geoaltersense",
    "core_gateway": "/api/core",
}


def _validate_url(value: str, name: str) -> str:
    parsed = urlsplit(value)
    if (
        parsed.scheme not in {"http", "https"}
        or not parsed.hostname
        or parsed.username
        or parsed.password
        or parsed.query
        or parsed.fragment
    ):
        raise ValueError(f"{name} must be an absolute HTTP(S) URL without credentials, query, or fragment")
    return value.rstrip("/")


def _validate_codespaces_parts(name: str, domain: str) -> tuple[str, str]:
    if not re.fullmatch(r"[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?", name):
        raise ValueError("CODESPACE_NAME is not a valid hostname label")
    if (
        not re.fullmatch(r"[A-Za-z0-9.-]+", domain)
        or domain.startswith(".")
        or domain.endswith(".")
        or ".." in domain
        or any(not label for label in domain.split("."))
    ):
        raise ValueError("GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN is not a valid domain")
    return name, domain


def _load_registry(env: dict[str, str]) -> dict:
    registry = json.loads(REGISTRY_PATH.read_text(encoding="utf-8"))
    services = registry.get("services")
    if not isinstance(services, dict) or not services:
        raise ValueError("Service registry must contain at least one service")

    ports: dict[int, str] = {}
    for service, config in services.items():
        names = PORT_OVERRIDE_NAMES.get(service, ())
        raw_port = next((env[name] for name in names if env.get(name)), config["port"])
        try:
            port = int(raw_port)
        except (TypeError, ValueError) as error:
            raise ValueError(f"Port for {service} must be an integer") from error
        if not 1 <= port <= 65535:
            raise ValueError(f"Port for {service} must be between 1 and 65535")
        if port in ports:
            raise ValueError(f"Port conflict: {service} and {ports[port]} both use port {port}")
        ports[port] = service
        config["port"] = port

    database = registry.get("database", {})
    try:
        database_port = int(env.get("MYSQL_PORT", database.get("port", 3306)))
    except (TypeError, ValueError) as error:
        raise ValueError("MYSQL_PORT must be an integer") from error
    if not 1 <= database_port <= 65535:
        raise ValueError("MYSQL_PORT must be between 1 and 65535")
    if database_port in ports:
        raise ValueError(f"Port conflict: database and {ports[database_port]} both use port {database_port}")
    database["port"] = database_port
    return registry


def build_runtime_config(env: dict[str, str] | None = None) -> dict:
    """Build validated service, database, and browser URL configuration.

    Args:
        env: Environment-variable mapping; defaults to the process environment.

    Returns:
        Runtime configuration containing service URLs, ports, and database settings.

    Raises:
        ValueError: If URL, port, or Codespaces configuration is invalid.
    """
    env = os.environ if env is None else env
    registry = _load_registry(env)
    name = env.get("CODESPACE_NAME", "").strip()
    domain = env.get("GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN", "").strip()
    in_codespaces = bool(name or domain)
    if in_codespaces and not (name and domain):
        raise ValueError("Codespaces URL discovery requires both CODESPACE_NAME and GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN")
    if in_codespaces:
        name, domain = _validate_codespaces_parts(name, domain)
        public_url_for_port = lambda port: f"https://{port}-{name}.{domain}"
        environment = "codespaces"
    else:
        host = env.get("DEV_HOST", "127.0.0.1").strip()
        if not re.fullmatch(r"[A-Za-z0-9.:-]+", host) or any(c in host for c in "/?#@"):
            raise ValueError("DEV_HOST must be a hostname or IP address")
        scheme = env.get("DEV_SCHEME", "http").strip().lower()
        if scheme not in {"http", "https"}:
            raise ValueError("DEV_SCHEME must be http or https")
        public_url_for_port = lambda port: f"{scheme}://{host}:{port}"
        environment = "local"

    services: dict[str, dict] = {}
    for service, config in registry["services"].items():
        port = config["port"]
        local_url = f"http://127.0.0.1:{port}"
        url_names = URL_OVERRIDE_NAMES.get(service, ())
        override = next((env[name].strip() for name in url_names if env.get(name, "").strip()), "")
        base_url = _validate_url(override, url_names[0]) if override else local_url
        public_url = public_url_for_port(port) if config.get("public") else None
        if service == "web_ui" and override:
            public_url = base_url

        service_info = {
            "baseUrl": base_url,
            "localUrl": local_url,
            "publicUrl": public_url,
            "browserBaseUrl": BROWSER_PROXY_PATHS.get(service, ""),
            "healthPath": config["healthPath"],
            "healthUrl": f"{local_url}{config['healthPath']}",
            "port": port,
            "required": bool(config.get("required", False)),
            "enabled": bool(config.get("enabled", True)),
            "public": bool(config.get("public", False)),
        }
        if config.get("readinessPath"):
            service_info["readinessPath"] = config["readinessPath"]
            service_info["readinessUrl"] = f"{local_url}{config['readinessPath']}"
        services[service] = service_info

    for alias, service in registry.get("aliases", {}).items():
        if service not in services:
            raise ValueError(f"Alias {alias} references unknown service {service}")
        services[alias] = dict(services[service])
        services[alias]["sharedService"] = service

    configured_database = registry["database"]
    database = {
        "host": env.get("MYSQL_HOST", configured_database.get("host", "127.0.0.1")).strip(),
        "port": configured_database["port"],
        "characterSet": configured_database.get("characterSet", "utf8mb4"),
        "collation": configured_database.get("collation", "utf8mb4_unicode_ci"),
        "timeZone": configured_database.get("timeZone", "+00:00"),
        "required": bool(configured_database.get("required", False)),
        "enabled": bool(configured_database.get("enabled", False)),
        "private": not bool(configured_database.get("public", False)),
    }
    if not database["host"] or any(char in database["host"] for char in "/?#@"):
        raise ValueError("MYSQL_HOST must be a hostname or IP address")

    return {
        "environment": environment,
        "application": "Arybit Population Intelligence Lab",
        "services": services,
        "database": database,
    }


def render_frontend_config(runtime_config: dict) -> str:
    """Serialize browser-safe service URLs into the frontend runtime JavaScript.

    Args:
        runtime_config: Validated configuration returned by ``build_runtime_config``.

    Returns:
        JavaScript that initializes the browser runtime configuration globals.
    """
    frontend_services = {}
    for name, config in runtime_config["services"].items():
        frontend_services[name] = {
            "baseUrl": config["browserBaseUrl"],
            "healthPath": config["healthPath"],
            "enabled": config["enabled"],
            "required": config["required"],
            "publicUrl": config["publicUrl"],
        }
    browser_runtime = {
        "environment": runtime_config["environment"],
        "application": runtime_config["application"],
        "services": frontend_services,
    }
    serialized = json.dumps(browser_runtime, separators=(",", ":"), ensure_ascii=True)
    return f"""(function (global) {{
  const runtime = Object.freeze({serialized});
  global.ARYBIT_RUNTIME_CONFIG = runtime;
  const prior = global.GEOALTERSENSE_CONFIG || {{}};
  global.GEOALTERSENSE_CONFIG = Object.freeze({{
    ...prior,
    API_BASE: prior.API_BASE || '/api/core',
    AUTH_API_BASE: prior.AUTH_API_BASE || '/api/geoaltersense',
    GEOALTERSENSE_API_BASE: prior.GEOALTERSENSE_API_BASE || '/api/geoaltersense',
    STAC_API_BASE: prior.STAC_API_BASE || '/api/geospatial/stac',
    USGS_M2M_BASE: prior.USGS_M2M_BASE || '/api/geospatial/usgs'
  }});
}})(globalThis);
"""


def _write_atomic(path: Path, contents: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    descriptor, temporary_name = tempfile.mkstemp(prefix=f".{path.name}.", dir=path.parent)
    temporary_path = Path(temporary_name)
    try:
        with os.fdopen(descriptor, "w", encoding="utf-8") as stream:
            stream.write(contents)
            stream.flush()
            os.fsync(stream.fileno())
        os.chmod(temporary_path, 0o600)
        os.replace(temporary_path, path)
    finally:
        temporary_path.unlink(missing_ok=True)


def print_summary(runtime_config: dict) -> None:
    """Print local service URLs, public URLs, and the private database endpoint.

    Args:
        runtime_config: Runtime configuration returned by ``build_runtime_config``.

    Side Effects:
        Writes the selected service and database endpoints to standard output.
    """
    for service in (
        "web_ui",
        "geospatial_api",
        "geoaltersense_gateway",
        "core_gateway",
    ):
        config = runtime_config["services"][service]
        status = "enabled" if config["enabled"] else "disabled"
        print(f"{service}: {config['localUrl']} [{status}]")
        if config["publicUrl"]:
            print(f"  public: {config['publicUrl']}")
    database = runtime_config["database"]
    print(f"database: {database['host']}:{database['port']} [private]")


def main() -> int:
    """Parse command-line options and emit or write runtime configuration.

    Returns:
        Exit status: zero on success, or two when configuration/output fails.
    """
    parser = argparse.ArgumentParser(description=__doc__)
    output = parser.add_mutually_exclusive_group()
    output.add_argument("--json", action="store_true", help="write the runtime configuration as JSON")
    output.add_argument("--javascript", action="store_true", help="write browser-safe frontend configuration")
    parser.add_argument("--write-json", type=Path, help="atomically write runtime JSON to this path")
    args = parser.parse_args()
    try:
        config = build_runtime_config()
        if args.write_json:
            _write_atomic(args.write_json, json.dumps(config, indent=2) + "\n")
        elif args.json:
            print(json.dumps(config, separators=(",", ":")))
        elif args.javascript:
            print(render_frontend_config(config), end="")
        else:
            print(f"Environment: {config['environment']}")
            print_summary(config)
    except (OSError, ValueError, KeyError, json.JSONDecodeError) as error:
        print(f"Runtime URL configuration error: {error}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())