#!/usr/bin/env python3
"""Serve the frontend with runtime URLs and same-origin private API proxies."""

from __future__ import annotations

import argparse
import http.client
import json
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

if __package__:
    from .dev_runtime import build_runtime_config, render_frontend_config
else:
    from dev_runtime import build_runtime_config, render_frontend_config


MAX_PROXY_BODY_BYTES = 10 * 1024 * 1024
REQUEST_TIMEOUT_SECONDS = 300
HOP_BY_HOP_HEADERS = {
    "connection",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "te",
    "trailer",
    "transfer-encoding",
    "upgrade",
}


class RuntimeConfigHandler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "ArybitRuntime"
    sys_version = ""

    def __init__(self, *args, runtime_config: dict, **kwargs):
        self.runtime_config = runtime_config
        super().__init__(*args, **kwargs)

    def end_headers(self) -> None:
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        super().end_headers()

    def do_GET(self) -> None:
        route = urlsplit(self.path).path
        if route == "/healthz":
            body = json.dumps(
                {"status": "ok", "service": "geoaltersense-web-ui"}
            ).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if route == "/js/runtime-config.js":
            try:
                body = render_frontend_config(build_runtime_config()).encode("utf-8")
            except (OSError, ValueError, KeyError) as error:
                self.send_error(503, f"Runtime URL configuration unavailable: {error}")
                return
            self.send_response(200)
            self.send_header("Content-Type", "application/javascript; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)
            return
        if self._is_proxy_path(route):
            self._proxy()
            return
        super().do_GET()

    def do_HEAD(self) -> None:
        if self._is_proxy_path(urlsplit(self.path).path):
            self._proxy()
            return
        super().do_HEAD()

    def do_POST(self) -> None:
        self._proxy()

    def do_PUT(self) -> None:
        self._proxy()

    def do_PATCH(self) -> None:
        self._proxy()

    def do_DELETE(self) -> None:
        self._proxy()

    def do_OPTIONS(self) -> None:
        self._proxy()

    @staticmethod
    def _is_proxy_path(path: str) -> bool:
        return any(
            path == prefix or path.startswith(prefix + "/")
            for prefix in ("/api/core", "/api/geoaltersense", "/api/geospatial")
        )

    def _proxy(self) -> None:
        route = urlsplit(self.path)
        paths = {
            "/api/core": "core_gateway",
            "/api/geoaltersense": "geoaltersense_gateway",
            "/api/geospatial": "geospatial_api",
        }
        prefix = next(
            (value for value in paths if route.path == value or route.path.startswith(value + "/")),
            None,
        )
        if prefix is None:
            self.send_error(404)
            return

        service = self.runtime_config["services"][paths[prefix]]
        if not service["enabled"]:
            self.send_error(503, "Upstream service is disabled")
            return

        upstream_path = route.path[len(prefix):] or "/"
        request_target = upstream_path
        if route.query:
            request_target += "?" + route.query

        content_length = self.headers.get("Content-Length")
        if self.headers.get("Transfer-Encoding"):
            self.send_error(501, "Chunked request bodies are not supported by the development proxy")
            return
        if content_length is None:
            body = None
        else:
            try:
                body_size = int(content_length)
            except ValueError:
                self.send_error(400, "Invalid Content-Length")
                return
            if body_size < 0 or body_size > MAX_PROXY_BODY_BYTES:
                self.send_error(413, "Request body exceeds the development proxy limit")
                return
            body = self.rfile.read(body_size)

        request_headers = [
            (name, value)
            for name, value in self.headers.items()
            if name.casefold() not in HOP_BY_HOP_HEADERS
            and name.casefold() not in {"host", "content-length"}
        ]
        if content_length is not None:
            request_headers.append(("Content-Length", content_length))
        request_headers.append(("X-Forwarded-Host", self.headers.get("Host", "")))
        request_headers.append(("X-Forwarded-Proto", "https" if self.headers.get("X-Forwarded-Proto") == "https" else "http"))

        connection = http.client.HTTPConnection(
            "127.0.0.1",
            service["port"],
            timeout=REQUEST_TIMEOUT_SECONDS,
        )
        response_started = False
        try:
            connection.request(
                self.command,
                request_target,
                body=body,
                headers=dict(request_headers),
            )
            response = connection.getresponse()
            self.send_response_only(response.status, response.reason)
            response_started = True
            for name, value in response.getheaders():
                lowered = name.casefold()
                if lowered in HOP_BY_HOP_HEADERS or lowered in {"server", "date"}:
                    continue
                self.send_header(name, value)
            self.send_header("Connection", "close")
            self.end_headers()
            self.close_connection = True
            if self.command != "HEAD":
                while True:
                    chunk = response.read(64 * 1024)
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    self.wfile.flush()
        except (OSError, http.client.HTTPException) as error:
            self.log_error("Private API proxy request failed: %s", error.__class__.__name__)
            if not response_started:
                try:
                    self.send_error(502, "Upstream service is unavailable")
                except (BrokenPipeError, ConnectionResetError):
                    pass
        finally:
            connection.close()


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="0.0.0.0")
    parser.add_argument("--port", type=int, default=3000)
    parser.add_argument("--directory", type=Path, required=True)
    args = parser.parse_args()
    if not args.directory.is_dir():
        parser.error(f"Frontend directory does not exist: {args.directory}")
    try:
        runtime_config = build_runtime_config()
    except (OSError, ValueError, KeyError) as error:
        print(f"Runtime URL configuration unavailable: {error}", file=sys.stderr)
        return 2
    handler = partial(
        RuntimeConfigHandler,
        directory=str(args.directory),
        runtime_config=runtime_config,
    )
    server = ThreadingHTTPServer((args.host, args.port), handler)
    server.daemon_threads = True
    print(f"Serving frontend on {args.host}:{args.port}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
