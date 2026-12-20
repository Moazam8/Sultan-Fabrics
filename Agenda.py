"""Single-computer Agenda launcher. Requires Python 3.9+."""
import json, os, shutil, webbrowser, threading
from http.server import HTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from datetime import datetime

root = Path(__file__).resolve().parent
folder = Path(os.getenv('AGENDA_HOME', Path.home() / 'AgendaData'))
folder.mkdir(parents=True, exist_ok=True)
file = folder / 'shop.json'
host = '127.0.0.1:3091'

class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Frame-Options', 'DENY')
        super().end_headers()

    def do_GET(self):
        if self.headers.get('Host') != host:
            return self.send_error(403)
        if self.path == '/records':
            data = file.read_bytes() if file.exists() else b'null'
            self.send_response(200)
            self.send_header('Content-Type','application/json')
            self.end_headers()
            self.wfile.write(data)
        elif self.path in ('/', '/index.html','/app.js','/style.css','/lucide.min.js','/font.woff2'):
            super().do_GET()
        else:
            self.send_error(404)

    do_HEAD = do_GET

    def do_POST(self):
        if (self.path != '/records' or self.headers.get('Host') != host
                or self.headers.get('Origin') != 'http://' + host
                or self.headers.get('Content-Type') != 'application/json'):
            return self.send_error(403)
        try:
            size = int(self.headers['Content-Length'])
            if not 0 < size <= 32*1024*1024:
                return self.send_error(413)
            data = json.loads(self.rfile.read(size))
            previous = json.loads(file.read_bytes()) if file.exists() else {'revision':0}
            if data['revision'] != previous['revision'] + 1:
                return self.send_error(409)
            if file.exists():
                day = datetime.now().strftime('%Y-%m-%d')
                backup = folder / ('backup-' + day + '.json')
                if not backup.exists():
                    shutil.copyfile(file,backup)
                shutil.copyfile(file,folder / 'previous.json')
            temp = folder / 'shop.tmp'
            temp.write_text(json.dumps(data,allow_nan=False),encoding='utf8')
            temp.replace(file)
        except (OSError,ValueError,TypeError,KeyError):
            return self.send_error(500)
        self.send_response(204)
        self.end_headers()

if __name__ == '__main__':
    os.chdir(root)
    server = HTTPServer(('127.0.0.1',3091),Handler)
    if not os.getenv('AGENDA_HEADLESS'):
        threading.Timer(.4, webbrowser.open, args=('http://' + host,)).start()
    print('Agenda is running. Keep this window open. Data folder:',folder)
    server.serve_forever()
