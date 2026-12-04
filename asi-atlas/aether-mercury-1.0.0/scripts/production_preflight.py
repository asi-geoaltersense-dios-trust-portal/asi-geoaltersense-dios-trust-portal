#!/usr/bin/env python3
"""
===============================================================================
Project:       Arybit ASI
Module:        ASI Python Node API
File:          asi-atlas-node-api/aether-mercury/docs/scripts/production_preflight.py
Version:       1.0.0.1.1
Description:   Python utility module production_preflight for the repository runtime.
Author:        Arybit Technologies
License:       Proprietary
===============================================================================

Responsibilities:
    - Implement the production_preflight utility behavior used by this subsystem.

Dependencies:
    - Python standard library and declared project dependencies

Security:
    - Validate inputs and keep secrets and sensitive payloads out of logs

Constraints:
    - Preserve existing runtime and public interfaces

===============================================================================
"""


from __future__ import annotations
"""Fail-closed preflight for deployment configuration; does not contact services."""
import os, sys
from urllib.parse import urlsplit
errors=[]; warnings=[]
get=lambda k: os.getenv(k,"").strip()
env=get("ENV") or get("ENVIRONMENT") or "development"
if env.lower() not in {"production","prod"}:
    warnings.append("ENV is not production; this is a configuration preflight only")
if not any(get(key) for key in ("INTERNAL_SERVICE_SECRET", "INTERNAL_SECRET", "AI_GATEWAY_INTERNAL_SECRET", "X_INTERNAL_SECRET")):
    errors.append("Missing required production setting: INTERNAL_SERVICE_SECRET (or a supported alias)")
for key in ("REDIS_URL","STORAGE_JWT_SECRET","CORS_ORIGINS"):
    if not get(key): errors.append(f"Missing required production setting: {key}")
auth=get("AUTH_MODE") or "remote"
if auth!="remote": errors.append("Production AUTH_MODE must be remote")
auth_url=urlsplit(get("AUTH_API_BASE") or "https://asi-authenticate-node-api.arybit.co.ke")
if auth_url.scheme!="https" or not auth_url.hostname or auth_url.username or auth_url.password:
    errors.append("AUTH_API_BASE must be an HTTPS URL without embedded credentials")
if get("DIOS_ALLOW_SQLITE_PRODUCTION").lower() in {"1","true","yes"}:
    errors.append("DIOS_ALLOW_SQLITE_PRODUCTION is unsafe; use a managed multi-instance persistence adapter")
if not get("DIOS_DATABASE_URL"):
    errors.append("DIOS_DATABASE_URL / managed persistence adapter is not configured; DIOS production is blocked")
if get("CORS_ORIGINS")=="*": errors.append("Wildcard CORS is not permitted in production")
for item in warnings: print("WARN:",item)
for item in errors: print("BLOCK:",item)
if errors:
    print(f"PREFLIGHT BLOCKED ({len(errors)} blocking findings)"); sys.exit(2)
print("Configuration preflight passed. This does not verify service connectivity, identity, database migrations, or deployment health.")