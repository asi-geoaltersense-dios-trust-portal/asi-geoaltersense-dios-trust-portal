"""
===============================================================================
Project:       Arybit ASI
Module:        ASI Python Node API
File:          asi-atlas-node-api/aether-mercury/docs/scripts/tests/test_dev_runtime.py
Version:       1.0.0.1.2
Description:   Python utility module test_dev_runtime for the repository runtime.
Author:        Arybit Technologies
License:       Proprietary
===============================================================================

Responsibilities:
    - Implement the test_dev_runtime utility behavior used by this subsystem.

Dependencies:
    - Python standard library and declared project dependencies

Security:
    - Validate inputs and keep secrets and sensitive payloads out of logs

Constraints:
    - Preserve existing runtime and public interfaces

===============================================================================
"""


from __future__ import annotations
"""Verify runtime URL discovery, environment validation, and UI proxy allowlists.

File: asi-atlas-node-api/aether-mercury/docs/scripts/tests/test_dev_runtime.py
Scenario:
    Exercise local and Codespaces configuration, browser-safe URLs, and proxy paths.
"""


import unittest

from scripts.dev_runtime import build_runtime_config, render_frontend_config
from scripts.dev_ui_server import RuntimeConfigHandler


class RuntimeConfigTests(unittest.TestCase):
    """Cover local, Codespaces, override, and frontend runtime configuration behavior."""

    def test_local_services_use_private_urls_and_shared_api_aliases(self):
        """Ensure local services use loopback URLs and share the geospatial API."""
        config = build_runtime_config({})
        services = config["services"]
        self.assertEqual(config["environment"], "local")
        self.assertEqual(services["web_ui"]["localUrl"], "http://127.0.0.1:3000")
        self.assertEqual(services["geospatial_api"]["baseUrl"], "http://127.0.0.1:8000")
        self.assertEqual(services["geospatial_api"]["browserBaseUrl"], "/api/geospatial")
        self.assertEqual(services["dios"]["baseUrl"], services["geospatial"]["baseUrl"])
        self.assertEqual(services["mevi"]["baseUrl"], services["geospatial"]["baseUrl"])
        self.assertEqual(services["mercury"]["baseUrl"], services["geospatial"]["baseUrl"])
        self.assertEqual(config["database"]["host"], "127.0.0.1")
        self.assertTrue(config["database"]["private"])

    def test_codespaces_urls_are_derived_from_runtime_variables(self):
        """Derive the public UI URL from Codespaces variables without exposing API URLs."""
        config = build_runtime_config({
            "CODESPACE_NAME": "silver-pancake-example",
            "GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN": "app.github.dev",
        })
        self.assertEqual(
            config["services"]["web_ui"]["publicUrl"],
            "https://3000-silver-pancake-example.app.github.dev",
        )
        self.assertEqual(
            config["services"]["geospatial_api"]["baseUrl"],
            "http://127.0.0.1:8000",
        )
        self.assertIsNone(config["services"]["geospatial_api"]["publicUrl"])

    def test_partial_codespaces_environment_fails_clearly(self):
        """Reject incomplete Codespaces configuration with an actionable error."""
        with self.assertRaisesRegex(ValueError, "requires both"):
            build_runtime_config({"CODESPACE_NAME": "example"})

    def test_explicit_overrides_are_validated(self):
        """Accept valid service URL overrides and reject URLs containing credentials."""
        config = build_runtime_config({"ARYBIT_GEOSPATIAL_URL": "https://api.example.test"})
        self.assertEqual(config["services"]["geospatial"]["baseUrl"], "https://api.example.test")
        with self.assertRaisesRegex(ValueError, "without credentials"):
            build_runtime_config({"ARYBIT_GEOSPATIAL_URL": "https://user:pass@api.example.test"})

    def test_frontend_config_uses_discovered_service_urls(self):
        """Expose browser-safe runtime URLs without database secrets or private hosts."""
        javascript = render_frontend_config(build_runtime_config({}))
        self.assertIn("global.ARYBIT_RUNTIME_CONFIG", javascript)
        self.assertIn("/api/geospatial", javascript)
        self.assertIn("/api/geoaltersense", javascript)
        self.assertNotIn("MYSQL_PASSWORD", javascript)
        self.assertNotIn("127.0.0.1:8000", javascript)

    def test_port_overrides_are_validated_and_conflicts_are_rejected(self):
        """Accept a valid UI port override and reject a port already assigned elsewhere."""
        config = build_runtime_config({"ARYBIT_WEB_UI_PORT": "3100"})
        self.assertEqual(config["services"]["web_ui"]["port"], 3100)
        with self.assertRaisesRegex(ValueError, "Port conflict"):
            build_runtime_config({"ARYBIT_WEB_UI_PORT": "8000"})

    def test_ui_proxy_only_accepts_configured_api_prefixes(self):
        """Allow configured API proxy prefixes and reject unknown service prefixes."""
        self.assertTrue(RuntimeConfigHandler._is_proxy_path("/api/geospatial/health"))
        self.assertTrue(RuntimeConfigHandler._is_proxy_path("/api/core/auth/login"))
        self.assertTrue(RuntimeConfigHandler._is_proxy_path("/api/geoaltersense/health"))
        self.assertFalse(RuntimeConfigHandler._is_proxy_path("/api/unknown/health"))


if __name__ == "__main__":
    unittest.main()