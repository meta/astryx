# Copyright (c) Meta Platforms, Inc. and affiliates.

"""A local HTTP server that answers byte ranges, for AstryxMediaCacheTests (scripts/media-test-native-ios.sh).

Serves the folder given as the first argument on 127.0.0.1 at a free port, prints "http://127.0.0.1:<port>/" and
serves until killed. `Range: bytes=a-b` (or `a-`) gets 206 with Content-Range; no Range gets the whole file.
"""
import http.server
import os
import re
import sys


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        path = self.translate_path(self.path)
        if not os.path.isfile(path):
            self.send_error(404)
            return
        size = os.path.getsize(path)
        match = re.match(r"bytes=(\d+)-(\d*)$", self.headers.get("Range", ""))
        start, end = 0, size - 1
        if match:
            start = int(match.group(1))
            end = min(int(match.group(2)), size - 1) if match.group(2) else size - 1
            self.send_response(206)
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        else:
            self.send_response(200)
        types = {".m3u8": "application/vnd.apple.mpegurl", ".vtt": "text/vtt", ".aac": "audio/aac"}
        self.send_header("Content-Type", types.get(os.path.splitext(path)[1], "audio/mp4"))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(end - start + 1))
        self.end_headers()
        with open(path, "rb") as f:
            f.seek(start)
            remaining = end - start + 1
            while remaining > 0:
                chunk = f.read(min(65536, remaining))
                if not chunk:
                    break
                try:
                    self.wfile.write(chunk)
                except (BrokenPipeError, ConnectionResetError):
                    return
                remaining -= len(chunk)


if __name__ == "__main__":
    os.chdir(sys.argv[1])
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    print(f"http://127.0.0.1:{server.server_address[1]}/", flush=True)
    server.serve_forever()
