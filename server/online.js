// Japan Empire – Online-Server (Cloudflare Worker + Durable Object)
// Ein Raum für alle Spieler: Positionen, Aussehen, Emotes (nur feste Sätze, kein freier Chat) und Rangliste.
const NAME_RE = /^[A-Za-z0-9_äöüÄÖÜß.-]{3,20}$/;
const BAD = ['fick', 'fuck', 'hure', 'nazi', 'hitler', 'arsch', 'bitch', 'nigg', 'schlampe', 'wichs', 'porno', 'sex'];
const okName = n => typeof n === 'string' && NAME_RE.test(n) && !BAD.some(b => n.toLowerCase().includes(b));
const COLOR = /^#[0-9a-fA-F]{6}$/, WORD = /^[a-z]{1,12}$/;
const ADMINS = ['crim'];
const HEX = /^[0-9a-f]{20,80}$/;
const ADM_ACTS = ['yen', 'heal', 'god', 'turbo', 'all', 'bring', 'place', 'kick'];
async function sha(t) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
const json = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*' } });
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
  constructor(ctx, env) { this.ctx = ctx; this.socks = new Map(); this.nextId = 1; this.posted = new Map(); this.banned = new Map(); this.fails = new Map(); this.saved = new Map(); }
  bc(m, except) { const d = JSON.stringify(m); for (const p of this.socks.values()) if (p.id !== except) { try { p.ws.send(d); } catch (e) { } } }
  async fetch(req) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' } });
    if (url.pathname === '/api/ws') {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket erwartet', { status: 426 });
      const name = url.searchParams.get('name') || '';
      if (!okName(name)) return new Response('Name nicht erlaubt', { status: 400 });
      if (this.socks.size >= 40) return new Response('Server voll', { status: 503 });
      const lname = name.toLowerCase();
      if ((this.banned.get(lname) || 0) > Date.now()) return new Response('Vom Admin entfernt', { status: 403 });
      // Name gehört dem, der ihn zuerst mit seinem Passwort benutzt hat
      const key = url.searchParams.get('key') || '';
      if (!HEX.test(key)) return new Response('Bitte neu anmelden', { status: 401 });
      const kh = await sha('jeo|' + lname + '|' + key), stored = await this.ctx.storage.get('acc:' + lname);
      if (stored && stored !== kh) return new Response('Name gehört jemand anderem', { status: 403 });
      if (!stored) await this.ctx.storage.put('acc:' + lname, kh);
      const pair = new WebSocketPair(), c = pair[0], s = pair[1]; s.accept();
      const id = this.nextId++, me = { id, name, ws: s, state: null, cfg: null, le: 0, admin: ADMINS.includes(lname) };
      for (const p of this.socks.values()) if (p.name.toLowerCase() === name.toLowerCase()) { try { p.ws.close(4000, 'neu verbunden'); } catch (e) { } this.socks.delete(p.id); this.bc({ t: 'leave', id: p.id }); }
      this.socks.set(id, me);
      s.send(JSON.stringify({ t: 'hello', id, admin: me.admin, players: [...this.socks.values()].filter(p => p.id !== id).map(p => ({ id: p.id, name: p.name, cfg: p.cfg, s: p.state, admin: p.admin })) }));
      this.bc({ t: 'join', id, name, admin: me.admin }, id);
      s.addEventListener('message', ev => {
        if (typeof ev.data !== 'string' || ev.data.length > 3000) return;
        let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (m.t === 's' && Array.isArray(m.s) && m.s.length <= 10) {
          me.state = m.s.map(v => typeof v === 'number' && isFinite(v) ? Math.round(v * 100) / 100 : typeof v === 'string' && WORD.test(v) ? v : 0);
          this.bc({ t: 's', id, s: me.state }, id);
        } else if (m.t === 'cfg') { me.cfg = cleanCfg(m.cfg); this.bc({ t: 'cfg', id, cfg: me.cfg }, id); }
        else if (m.t === 'e' && Number.isInteger(m.e) && m.e >= 0 && m.e < 12) { const now = Date.now(); if (now - me.le < 1500) return; me.le = now; this.bc({ t: 'e', id, e: m.e }, id); }
        else if (m.t === 'bm' && Number.isInteger(m.to) && m.d && typeof m.d === 'object') {
          // Badminton-Duell: nur Zahlen und feste Befehle an genau einen Mitspieler weiterleiten
          const now = Date.now(); if (now - (me.bmT || 0) < 1000) { if ((me.bmN = (me.bmN || 0) + 1) > 30) return; } else { me.bmT = now; me.bmN = 0; }
          const tg = this.socks.get(m.to); if (!tg || !['inv', 'acc', 'no', 'hit', 'st', 'pt', 'end'].includes(m.d.k)) return;
          const d = { k: m.d.k }; for (const key of ['x', 'y', 'vx', 'vy', 'hold', 'side', 'slot', 'a', 'b', 'srv', 'win']) { const v = m.d[key]; if (typeof v === 'number' && isFinite(v)) d[key] = Math.round(v * 1000) / 1000; }
          try { tg.ws.send(JSON.stringify({ t: 'bm', from: id, name, d })); } catch (e) { }
        }
        else if (m.t === 'adm' && me.admin && ADM_ACTS.includes(m.a)) {
          // Admin-Befehl an einen Spieler oder an alle
          const targets = m.to === 'all' ? [...this.socks.values()].filter(p => p.id !== id) : [this.socks.get(m.to)].filter(Boolean);
          const arg = Array.isArray(m.arg) && m.arg.length <= 3 && m.arg.every(v => typeof v === 'number' && isFinite(v)) ? m.arg : typeof m.arg === 'string' && m.arg.length <= 40 ? m.arg : null;
          for (const p of targets) {
            if (m.a === 'kick') { if (p.admin) continue; this.banned.set(p.name.toLowerCase(), Date.now() + 10 * 60000); try { p.ws.send(JSON.stringify({ t: 'adm', a: 'kick', from: name })); p.ws.close(4002, 'Vom Admin entfernt'); } catch (e) { } this.socks.delete(p.id); this.bc({ t: 'leave', id: p.id }); }
            else try { p.ws.send(JSON.stringify({ t: 'adm', a: m.a, arg, from: name })); } catch (e) { }
          }
        }
      });
      const bye = () => { if (this.socks.get(id) === me) { this.socks.delete(id); this.bc({ t: 'leave', id }); } };
      s.addEventListener('close', bye); s.addEventListener('error', bye);
      return new Response(null, { status: 101, webSocket: c });
    }
    // Cloud-Spielstand: in der Datenbank (Durable-Object-Speicher), geschützt mit dem Passwort-Schlüssel des Kontos
    if ((url.pathname === '/api/save' || url.pathname === '/api/load') && req.method === 'POST') {
      let d; try { d = await req.json(); } catch (e) { return json({ ok: false }, 400); }
      if (!d || !okName(d.name) || !HEX.test(d.key || '')) return json({ ok: false, err: 'daten' }, 400);
      const lname = d.name.toLowerCase(), now = Date.now();
      const fl = this.fails.get(lname) || { n: 0, t: 0 }; if (fl.n >= 6 && now - fl.t < 60000) return json({ ok: false, err: 'zu oft' }, 429);
      const kh = await sha('jeo|' + lname + '|' + d.key), stored = await this.ctx.storage.get('acc:' + lname);
      if (stored && stored !== kh) { this.fails.set(lname, { n: (now - fl.t < 60000 ? fl.n : 0) + 1, t: now }); return json({ ok: false, err: 'passwort' }, 403); }
      if (url.pathname === '/api/load') {
        if (!stored) return json({ ok: false, err: 'kein Konto' }, 404);
        const sv = await this.ctx.storage.get('save:' + lname);
        return json({ ok: true, t: sv ? sv.t : 0, data: sv ? sv.data : null });
      }
      if (typeof d.data !== 'string' || d.data.length > 100000) return json({ ok: false, err: 'zu groß' }, 400);
      if (now - (this.saved.get(lname) || 0) < 3000) return json({ ok: false, err: 'zu oft' }, 429);
      this.saved.set(lname, now);
      if (!stored) await this.ctx.storage.put('acc:' + lname, kh);
      await this.ctx.storage.put('save:' + lname, { t: now, data: d.data });
      return json({ ok: true, t: now });
    }
    // Anträge für ein Custom-Haus: Bild + kurzer Text, nur Admins sehen sie
    if (url.pathname.startsWith('/api/house/') && req.method === 'POST') {
      let d; try { d = await req.json(); } catch (e) { return json({ ok: false }, 400); }
      if (!d || !okName(d.name) || !HEX.test(d.key || '')) return json({ ok: false, err: 'daten' }, 400);
      const lname = d.name.toLowerCase(), now = Date.now();
      const fl = this.fails.get(lname) || { n: 0, t: 0 }; if (fl.n >= 6 && now - fl.t < 60000) return json({ ok: false, err: 'zu oft' }, 429);
      const kh = await sha('jeo|' + lname + '|' + d.key), stored = await this.ctx.storage.get('acc:' + lname);
      if (!stored) return json({ ok: false, err: 'kein Konto' }, 403);
      if (stored !== kh) { this.fails.set(lname, { n: (now - fl.t < 60000 ? fl.n : 0) + 1, t: now }); return json({ ok: false, err: 'passwort' }, 403); }
      const admin = ADMINS.includes(lname), idx = (await this.ctx.storage.get('hreq')) || [];
      const op = url.pathname.slice(11);
      if (op === 'send') {
        const mine = idx.filter(r => r.from === lname && r.st === 'neu');
        if (mine.length >= 3) return json({ ok: false, err: 'Du hast schon 3 offene Anträge.' }, 429);
        const last = idx.filter(r => r.from === lname).reduce((m, r) => Math.max(m, r.t), 0);
        if (now - last < 120000) return json({ ok: false, err: 'Warte kurz, bevor du noch einen Antrag schickst.' }, 429);
        const hasImg = typeof d.img === 'string' && d.img.length > 0;
        if (hasImg && (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(d.img) || d.img.length > 110000)) return json({ ok: false, err: 'Bild ungültig oder zu groß' }, 400);
        let txt = typeof d.text === 'string' ? d.text : '';
        txt = txt.replace(/[<>]/g, '').replace(/https?:\/\/\S+|www\.\S+|\S+\.(de|com|net|org|io|gg|tv)\b\S*/gi, '[Link entfernt]').replace(/\S+@\S+/g, '[entfernt]').replace(/(\+?\d[\d\s\/-]{6,}\d)/g, '[Nummer entfernt]').slice(0, 300);
        for (const b of BAD) txt = txt.replace(new RegExp(b, 'gi'), '***');
        if (!hasImg && txt.trim().length < 3) return json({ ok: false, err: 'Schreib etwas oder wähle ein Bild.' }, 400);
        const place = typeof d.place === 'string' ? d.place.replace(/[<>]/g, '').slice(0, 60) : '';
        const id = now.toString(36) + Math.random().toString(36).slice(2, 6);
        if (hasImg) await this.ctx.storage.put('himg:' + id, d.img);
        idx.push({ id, from: lname, fromN: d.name, place, text: txt, t: now, st: 'neu', img: hasImg }); if (idx.length > 300) { const old = idx.shift(); await this.ctx.storage.delete('himg:' + old.id); }
        await this.ctx.storage.put('hreq', idx);
        for (const p of this.socks.values()) if (p.admin) try { p.ws.send(JSON.stringify({ t: 'hreq' })); } catch (e) { }
        return json({ ok: true, id });
      }
      if (op === 'mine') return json({ ok: true, list: idx.filter(r => r.from === lname).map(r => ({ id: r.id, place: r.place, text: r.text, t: r.t, st: r.st })) });
      if (!admin) return json({ ok: false, err: 'nur Admins' }, 403);
      if (op === 'list') return json({ ok: true, list: idx.slice().reverse() });
      if (op === 'img') { const im = await this.ctx.storage.get('himg:' + d.id); return json({ ok: !!im, img: im || null }); }
      if (op === 'set') {
        const r = idx.find(x => x.id === d.id); if (!r) return json({ ok: false, err: 'weg' }, 404);
        if (d.st === 'del') { idx.splice(idx.indexOf(r), 1); await this.ctx.storage.delete('himg:' + r.id); }
        else if (['neu', 'arbeit', 'ok', 'nein'].includes(d.st)) r.st = d.st; else return json({ ok: false }, 400);
        await this.ctx.storage.put('hreq', idx); return json({ ok: true });
      }
      return json({ ok: false }, 404);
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
