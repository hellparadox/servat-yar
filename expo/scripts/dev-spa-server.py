"""Static SPA server for dev web exports (local repro only).

Serves an `expo export --platform web --dev` output folder with an
index.html fallback for route paths, so expo-router's client-side
history routing works from a plain static folder.

Usage: python3 dev-spa-server.py <export-dir> [port]
"""
import http.server
import os
import sys

root = sys.argv[1] if len(sys.argv) > 1 else "."
port = int(sys.argv[2]) if len(sys.argv) > 2 else 8099


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=root, **kwargs)

    def do_GET(self):
        path = self.path.lstrip("/").split("?")[0]
        target = os.path.join(root, path)
        if path and not os.path.exists(target):
            self.path = "/index.html"
        return super().do_GET()

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
