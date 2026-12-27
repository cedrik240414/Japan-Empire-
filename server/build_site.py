#!/usr/bin/env python3
"""Baut server/_worker.js für Cloudflare Pages: Spieldateien, Versionsnummer und /api-Weiterleitung zum Online-Server."""
import hashlib, json, os, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
FILES = {'/index.html': ('index.html', 'text/html; charset=utf-8'), '/game.js': ('game.js', 'application/javascript; charset=utf-8'),
         '/vendor/three.min.js': ('vendor/three.min.js', 'application/javascript; charset=utf-8'),
         '/manifest.webmanifest': ('app/manifest.webmanifest', 'application/manifest+json'), '/sw.js': ('app/sw.js', 'application/javascript; charset=utf-8')}
import base64
BIN = {'/icon-192.png': 'app/icon-192.png', '/icon-512.png': 'app/icon-512.png'}
data = {p: open(os.path.join(R, f), encoding='utf-8').read() for p, (f, _) in FILES.items()}
# Spielcode für die Website schützen (unlesbar + Selbstschutz). Fallback: Original, falls Node fehlt.
import subprocess
try:
    subprocess.run(['node', os.path.join(R, 'server', 'protect.mjs')], check=True)
    data['/game.js'] = open(os.path.join(R, 'server', 'game.protected.js'), encoding='utf-8').read()
except Exception as e:
    print('WARNUNG: Code-Schutz übersprungen:', e)
ver = hashlib.sha1((data['/index.html'] + data['/game.js']).encode()).hexdigest()[:10]
parts = [f"{json.dumps(p)}: [{json.dumps(data[p])}, {json.dumps(ct)}]" for p, (_, ct) in FILES.items()]
parts += [f"{json.dumps(p)}: [{json.dumps(base64.b64encode(open(os.path.join(R, f), 'rb').read()).decode())}, 'image/png', 1]" for p, f in BIN.items()]
w = "const V = " + json.dumps(ver) + ";\nconst F = {\n" + ",\n".join(parts) + """
};
export default { async fetch(req, env) {
  let p = new URL(req.url).pathname;
  if (p.startsWith('/api/')) return env.ROOM.get(env.ROOM.idFromName('global')).fetch(req);
  if (p === '/version.json') return new Response(JSON.stringify({ v: V }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  if (p === '/' || p === '') p = '/index.html';
  const f = F[p]; if (!f) return new Response('Nicht gefunden', { status: 404 });
  if (f[2]) return new Response(Uint8Array.from(atob(f[0]), c => c.charCodeAt(0)), { headers: { 'content-type': f[1], 'cache-control': 'public, max-age=86400' } });
  return new Response(f[0], { headers: { 'content-type': f[1], 'cache-control': 'no-cache' } });
} };
"""
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '_worker.js')
open(out, 'w').write(w)
print(ver, len(w))
