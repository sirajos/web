"""Local preview server that behaves like the Vercel deployment.

Serves the site from the repo root, applies the headers from vercel.json
(including the Content Security Policy) and returns 404.html for unknown paths.

    python3 scripts/serve.py          # http://localhost:4321
    python3 scripts/serve.py 8000     # another port
"""
import http.server
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 4321
RULES = [
    (re.compile("^" + rule["source"] + "$"), rule["headers"])
    for rule in json.loads((ROOT / "vercel.json").read_text()).get("headers", [])
]


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        path = self.path.split("?", 1)[0].split("#", 1)[0]
        for pattern, headers in RULES:
            if pattern.match(path):
                for header in headers:
                    self.send_header(header["key"], header["value"])
        super().end_headers()

    def send_error(self, code, message=None, explain=None):
        page = ROOT / "404.html"
        if code == 404 and page.exists():
            body = page.read_bytes()
            self.send_response(404)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(body)
            return
        super().send_error(code, message, explain)


if __name__ == "__main__":
    print(f"Serving {ROOT} at http://localhost:{PORT}")
    http.server.ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
