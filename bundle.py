"""Rebuild the standalone HTML from the shared UI."""
from pathlib import Path
from base64 import b64encode
from html import escape

def read(name):
    return Path(name).read_text(encoding="utf8")

css = read("style.css").replace("font.woff2", "data:font/woff2;base64," + b64encode(Path("font.woff2").read_bytes()).decode())
html = read("index.html").replace('<link rel="stylesheet" href="style.css" />', '<style>'+css+'</style>')
for name in ["lucide.min.js","app.js"]:
    script = read(name)
    if name == "app.js":
        script = read("offline.js") + "\n" + script
    assert "</script" not in script.lower()
    html = html.replace(f'<script src="{name}"></script>', '<script>'+script+'\n</script>')
licenses = '\n'.join(escape(read(n+'-license.txt')) for n in ['font','lucide'])
Path("Agenda.html").write_text(html.replace('</body>', '<pre hidden>'+licenses+'</pre></body>'),encoding='utf8')
