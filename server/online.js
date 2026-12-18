// Japan Empire – Online-Server (Cloudflare Worker + Durable Object)
// Ein Raum für alle Spieler: Positionen, Aussehen, Emotes (nur feste Sätze, kein freier Chat) und Rangliste.
const NAME_RE = /^[A-Za-z0-9_äöüÄÖÜß.-]{3,20}$/;
const BAD = ['fick', 'fuck', 'hure', 'nazi', 'hitler', 'arsch', 'bitch', 'nigg', 'schlampe', 'wichs', 'porno', 'sex'];
const okName = n => typeof n === 'string' && NAME_RE.test(n) && !BAD.some(b => n.toLowerCase().includes(b));
const COLOR = /^#[0-9a-fA-F]{6}$/, WORD = /^[a-z]{1,12}$/;
const json = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
function cleanCfg(c) {
  if (!c || typeof c !== 'object') return null;
  const o = { char: Number.isInteger(c.char) && c.char >= 0 && c.char < 200 ? c.char : 0 };
  if (c.look && typeof c.look === 'object') {
    const l = c.look, L = {};
    for (const k of ['skin', 'eye', 'glow', 'hairC', 'top', 'bottom', 'shirt', 'acc1', 'shoe', 'tatC']) if (COLOR.test(l[k])) L[k] = l[k];
    for (const k of ['hair', 'outfit']) if (WORD.test(l[k])) L[k] = l[k];
    L.f = l.f ? 1 : 0; L.scale = typeof l.scale === 'number' ? Math.min(1.2, Math.max(.8, l.scale)) : 1;
    L.extras = Array.isArray(l.extras) ? l.extras.filter(e => WORD.test(e)).slice(0, 14) : [];
    o.look = L;
  }
  return o;
}
export class Room {
  constructor(ctx, env) { this.ctx = ctx; this.socks = new Map(); this.nextId = 1; this.posted = new Map(); }
  bc(m, except) { const d = JSON.stringify(m); for (const p of this.socks.values()) if (p.id !== except) { try { p.ws.send(d); } catch (e) { } } }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/api/ws') {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket erwartet', { status: 426 });
      const name = url.searchParams.get('name') || '';
      if (!okName(name)) return new Response('Name nicht erlaubt', { status: 400 });
      if (this.socks.size >= 40) return new Response('Server voll', { status: 503 });
      const pair = new WebSocketPair(), c = pair[0], s = pair[1]; s.accept();
      const id = this.nextId++, me = { id, name, ws: s, state: null, cfg: null, le: 0 };
      for (const p of this.socks.values()) if (p.name.toLowerCase() === name.toLowerCase()) { try { p.ws.close(4000, 'neu verbunden'); } catch (e) { } this.socks.delete(p.id); this.bc({ t: 'leave', id: p.id }); }
      this.socks.set(id, me);
      s.send(JSON.stringify({ t: 'hello', id, players: [...this.socks.values()].filter(p => p.id !== id).map(p => ({ id: p.id, name: p.name, cfg: p.cfg, s: p.state })) }));
      this.bc({ t: 'join', id, name }, id);
      s.addEventListener('message', ev => {
        if (typeof ev.data !== 'string' || ev.data.length > 3000) return;
        let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (m.t === 's' && Array.isArray(m.s) && m.s.length <= 10) {
          me.state = m.s.map(v => typeof v === 'number' && isFinite(v) ? Math.round(v * 100) / 100 : typeof v === 'string' && WORD.test(v) ? v : 0);
          this.bc({ t: 's', id, s: me.state }, id);
        } else if (m.t === 'cfg') { me.cfg = cleanCfg(m.cfg); this.bc({ t: 'cfg', id, cfg: me.cfg }, id); }
        else if (m.t === 'e' && Number.isInteger(m.e) && m.e >= 0 && m.e < 12) { const now = Date.now(); if (now - me.le < 1500) return; me.le = now; this.bc({ t: 'e', id, e: m.e }, id); }
      });
      const bye = () => { if (this.socks.get(id) === me) { this.socks.delete(id); this.bc({ t: 'leave', id }); } };
      s.addEventListener('close', bye); s.addEventListener('error', bye);
      return new Response(null, { status: 101, webSocket: c });
    }
    if (url.pathname === '/api/top') {
      const b = (await this.ctx.storage.get('board')) || [];
      return json({ top: b.slice(0, 30), online: this.socks.size, players: [...this.socks.values()].map(p => p.name) });
    }
    if (url.pathname === '/api/score' && req.method === 'POST') {
      let d; try { d = await req.json(); } catch (e) { return json({ ok: false }, 400); }
      if (!okName(d.name)) return json({ ok: false, err: 'name' }, 400);
      const key = d.name.toLowerCase(), now = Date.now();
      if (now - (this.posted.get(key) || 0) < 15000) return json({ ok: false, err: 'zu oft' }, 429);
      this.posted.set(key, now);
      const n = (v, max) => Number.isInteger(v) && v >= 0 ? Math.min(v, max) : 0;
      const lvl = n(d.lvl, 200), kills = n(d.kills, 100000), temples = n(d.temples, 16), style = WORD.test(d.style) ? d.style : '';
      const score = lvl * 1000 + temples * 500 + kills * 5;
      const b = (await this.ctx.storage.get('board')) || [];
      const i = b.findIndex(e => e.name.toLowerCase() === key);
      if (i >= 0) { if (b[i].score >= score) { b[i].t = now; await this.ctx.storage.put('board', b); return json({ ok: true, rank: i + 1 }); } b.splice(i, 1); }
      b.push({ name: d.name, score, lvl, kills, temples, style, t: now });
      b.sort((a, c) => c.score - a.score); b.length = Math.min(b.length, 200);
      await this.ctx.storage.put('board', b);
      return json({ ok: true, rank: b.findIndex(e => e.name.toLowerCase() === key) + 1 });
    }
    return new Response('Nicht gefunden', { status: 404 });
  }
}
export default { async fetch(req, env) { return env.ROOM.get(env.ROOM.idFromName('global')).fetch(req); } };
