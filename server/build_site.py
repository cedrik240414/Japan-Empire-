#!/usr/bin/env python3
"""Baut server/_worker.js für Cloudflare Pages: Spieldateien, Versionsnummer und /api-Weiterleitung zum Online-Server."""
import hashlib, json, os, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
FILES = {'/index.html': ('index.html', 'text/html; charset=utf-8'), '/game.js': ('game.js', 'application/javascript; charset=utf-8'),
         '/vendor/three.min.js': ('vendor/three.min.js', 'application/javascript; charset=utf-8')}
data = {p: open(os.path.join(R, f), encoding='utf-8').read() for p, (f, _) in FILES.items()}
ver = hashlib.sha1((data['/index.html'] + data['/game.js']).encode()).hexdigest()[:10]
parts = [f"{json.dumps(p)}: [{json.dumps(data[p])}, {json.dumps(ct)}]" for p, (_, ct) in FILES.items()]
w = "const V = " + json.dumps(ver) + ";\nconst F = {\n" + ",\n".join(parts) + """
};
export default { async fetch(req, env) {
  let p = new URL(req.url).pathname;
  if (p.startsWith('/api/')) return env.ROOM.get(env.ROOM.idFromName('global')).fetch(req);
  if (p === '/version.json') return new Response(JSON.stringify({ v: V }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  if (p === '/' || p === '') p = '/index.html';
  const f = F[p]; if (!f) return new Response('Nicht gefunden', { status: 404 });
  return new Response(f[0], { headers: { 'content-type': f[1], 'cache-control': 'no-cache' } });
} };
"""
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '_worker.js')
open(out, 'w').write(w)
print(ver, len(w))
