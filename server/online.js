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
      if (!stored) { await this.ctx.storage.put('acc:' + lname, kh); await this.ctx.storage.put('accT:' + lname, Date.now()); }
      else if (!(await this.ctx.storage.get('accT:' + lname))) await this.ctx.storage.put('accT:' + lname, Date.now() - 3 * 864e5); // alte Konten gelten als alt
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
          { const x = +m.s[0] || 0, z = +m.s[2] || 0, mi = Math.floor(Date.now() / 60000); if (me.px != null && Math.hypot(x - me.px, z - me.pz) > 1.5 && mi !== me.actM) { me.actM = mi; me.act = (me.act || 0) + 1; } me.px = x; me.pz = z; } // aktive Spielminuten (gegen Bots)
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
      const bye = () => { if (me.act) { const a = me.act; me.act = 0; this.ctx.storage.get('play:' + lname).then(v => this.ctx.storage.put('play:' + lname, (v || 0) + a)).catch(() => { }); } if (this.socks.get(id) === me) { this.socks.delete(id); this.bc({ t: 'leave', id }); } };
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
      if (!stored) { await this.ctx.storage.put('acc:' + lname, kh); await this.ctx.storage.put('accT:' + lname, Date.now()); }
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
    // JapanTube: Videos, die IM SPIEL aufgenommen wurden – feste Titel, keine Kommentare, melden + Admin-Löschen
    if (url.pathname === '/api/tube/video' && req.method === 'GET') {
      const id = url.searchParams.get('id') || ''; if (!/^v[0-9a-z]{6,20}$/.test(id)) return new Response('x', { status: 400 });
      const idx = (await this.ctx.storage.get('tube')) || [], v = idx.find(x => x.id === id); if (!v) return new Response('weg', { status: 404 });
      const keys = []; for (let i = 0; i < v.n; i++) keys.push('tv:' + id + ':' + i);
      const got = await this.ctx.storage.get(keys), parts = keys.map(k => got.get(k)).filter(Boolean), out = new Uint8Array(parts.reduce((a, b) => a + b.byteLength, 0));
      let o = 0; for (const b of parts) { out.set(new Uint8Array(b), o); o += b.byteLength; }
      return new Response(out, { headers: { 'content-type': v.mime, 'cache-control': 'public, max-age=86400', 'access-control-allow-origin': '*' } });
    }
    if (url.pathname.startsWith('/api/tube/') && req.method === 'POST') {
      let d; try { d = await req.json(); } catch (e) { return json({ ok: false }, 400); }
      if (!d || !okName(d.name) || !HEX.test(d.key || '')) return json({ ok: false, err: 'daten' }, 400);
      const lname = d.name.toLowerCase(), now = Date.now();
      const fl = this.fails.get(lname) || { n: 0, t: 0 }; if (fl.n >= 6 && now - fl.t < 60000) return json({ ok: false, err: 'zu oft' }, 429);
      const kh = await sha('jeo|' + lname + '|' + d.key), stored = await this.ctx.storage.get('acc:' + lname);
      if (!stored) return json({ ok: false, err: 'kein Konto' }, 403);
      if (stored !== kh) { this.fails.set(lname, { n: (now - fl.t < 60000 ? fl.n : 0) + 1, t: now }); return json({ ok: false, err: 'passwort' }, 403); }
      const admin = ADMINS.includes(lname), op = url.pathname.slice(10);
      const idx = (await this.ctx.storage.get('tube')) || [], subs = (await this.ctx.storage.get('tsubs')) || {}; // subs[kanal] = [abonnenten]
      // Gegen Bots: Geld gibt es nur für echte Spieler – Konto mind. 2 Tage alt, mind. 20 Minuten wirklich gespielt, nicht vom selben Internet-Anschluss wie der Kanal
      const ipH = (await sha('tip|' + (req.headers.get('cf-connecting-ip') || '?'))).slice(0, 16);
      const live = [...this.socks.values()].find(p => p.name.toLowerCase() === lname), playMin = ((await this.ctx.storage.get('play:' + lname)) || 0) + (live && live.act || 0);
      const accT = (await this.ctx.storage.get('accT:' + lname)) || now, real = now - accT > 2 * 864e5 && playMin >= 20;
      const ownerIps = async ch => (await this.ctx.storage.get('tips:' + ch)) || [];
      const noteIp = async () => { const l = await ownerIps(lname); if (!l.includes(ipH)) { l.push(ipH); await this.ctx.storage.put('tips:' + lname, l.slice(-20)); } };
      const earn = async (who, y, what) => { const k = 'tearn:' + who, e = (await this.ctx.storage.get(k)) || { y: 0, views: 0, subs: 0 }; e.y += y; e[what]++; await this.ctx.storage.put(k, e); };
      await noteIp();
      const pub = v => ({ id: v.id, ch: v.ch, chN: v.chN, title: v.title, icon: v.icon, t: v.t, dur: v.dur, views: v.views, thumb: v.thumb, subs: (subs[v.ch] || []).length, mine: v.ch === lname });
      const del = async v => { const keys = []; for (let i = 0; i < v.n; i++) keys.push('tv:' + v.id + ':' + i); await this.ctx.storage.delete(keys); await this.ctx.storage.delete('tvw:' + v.id); idx.splice(idx.indexOf(v), 1); };
      if (op === 'upload') {
        const T = Number(d.title), b64 = typeof d.data === 'string' ? d.data : '', mime = /^video\/(mp4|webm)$/.test(d.mime) ? d.mime : null;
        if (!Number.isInteger(T) || T < 0 || T > 40 || !mime || !b64 || b64.length > 14e6) return json({ ok: false, err: 'Video zu groß oder ungültig (max. 60 Sekunden).' }, 400);
        const thumb = typeof d.thumb === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(d.thumb) && d.thumb.length < 60000 ? d.thumb : null;
        const mine = idx.filter(v => v.ch === lname), today = mine.filter(v => now - v.t < 864e5).length;
        if (today >= 5 && !admin) return json({ ok: false, err: 'Du kannst höchstens 5 Videos pro Tag hochladen.' }, 429);
        if (mine.length >= 12) await del(mine.sort((a, b) => a.t - b.t)[0]); // höchstens 12 Videos pro Kanal: das älteste fliegt raus
        let bin; try { const s2 = atob(b64); bin = new Uint8Array(s2.length); for (let i = 0; i < s2.length; i++) bin[i] = s2.charCodeAt(i); } catch (e) { return json({ ok: false, err: 'kaputt' }, 400); }
        const id = 'v' + now.toString(36) + Math.floor(Math.random() * 1e4).toString(36), CH = 120000, n = Math.ceil(bin.length / CH), put = {};
        for (let i = 0; i < n; i++) put['tv:' + id + ':' + i] = bin.slice(i * CH, (i + 1) * CH).buffer;
        const ks = Object.keys(put); for (let i = 0; i < ks.length; i += 100) { const o2 = {}; for (const k of ks.slice(i, i + 100)) o2[k] = put[k]; await this.ctx.storage.put(o2); }
        idx.push({ id, ch: lname, chN: d.name, title: T, icon: Math.max(0, Math.min(15, Number(d.icon) || 0)), t: now, dur: Math.max(1, Math.min(60, Math.round(Number(d.dur) || 1))), views: 0, n, mime, thumb, rep: [] });
        while (idx.length > 400) await del(idx.slice().sort((a, b) => a.t - b.t)[0]);
        await this.ctx.storage.put('tube', idx); return json({ ok: true, id });
      }
      if (op === 'list') {
        const vis = idx.filter(v => (v.rep || []).length < 3 || admin);
        let l = vis;
        if (d.ch) l = vis.filter(v => v.ch === String(d.ch).toLowerCase());
        else if (d.feed === 'subs') l = vis.filter(v => (subs[v.ch] || []).includes(lname));
        else if (d.feed === 'top') l = vis.slice().sort((a, b) => b.views - a.views);
        if (d.feed !== 'top') l = l.slice().sort((a, b) => b.t - a.t);
        const mySubs = Object.keys(subs).filter(c => subs[c].includes(lname));
        return json({ ok: true, list: l.slice(0, 40).map(v => Object.assign(pub(v), admin ? { rep: (v.rep || []).length } : {})), mySubs, admin });
      }
      const v = d.id ? idx.find(x => x.id === d.id) : null;
      if (op === 'view') {
        if (!v) return json({ ok: false }, 404);
        if (v.ch === lname) return json({ ok: true, own: true }); // eigene Aufrufe zählen nicht
        const w = (await this.ctx.storage.get('tvw:' + v.id)) || []; if (w.includes(lname)) return json({ ok: true, again: true });
        const wi = (await this.ctx.storage.get('tvi:' + v.id)) || [], pays = real && !(await ownerIps(v.ch)).includes(ipH) && !wi.includes(ipH);
        w.push(lname); await this.ctx.storage.put('tvw:' + v.id, w.slice(-2000)); v.views++; await this.ctx.storage.put('tube', idx);
        if (pays) { wi.push(ipH); await this.ctx.storage.put('tvi:' + v.id, wi.slice(-2000)); await earn(v.ch, 25, 'views'); }
        return json({ ok: true, views: v.views, paid: pays });
      }
      if (op === 'sub') {
        const ch = String(d.ch || '').toLowerCase(); if (!okName(ch) || ch === lname) return json({ ok: false, err: 'Du kannst dich nicht selbst abonnieren.' }, 400);
        if (!idx.some(x => x.ch === ch) && !subs[ch]) return json({ ok: false }, 404);
        const l = subs[ch] || (subs[ch] = []), i = l.indexOf(lname);
        if (d.on && i < 0) { l.push(lname); const paid = (await this.ctx.storage.get('tpaid:' + ch)) || []; if (real && !paid.includes(lname) && !paid.includes('ip:' + ipH) && !(await ownerIps(ch)).includes(ipH)) { paid.push(lname, 'ip:' + ipH); await this.ctx.storage.put('tpaid:' + ch, paid.slice(-5000)); await earn(ch, 150, 'subs'); } }
        if (!d.on && i >= 0) l.splice(i, 1);
        await this.ctx.storage.put('tsubs', subs); return json({ ok: true, subs: l.length, on: l.includes(lname) });
      }
      if (op === 'me') { // verdiente Yen abholen
        const k = 'tearn:' + lname, e = (await this.ctx.storage.get(k)) || { y: 0, views: 0, subs: 0 }; if (e.y) await this.ctx.storage.put(k, { y: 0, views: 0, subs: 0 });
        return json({ ok: true, earn: e, subs: (subs[lname] || []).length, videos: idx.filter(x => x.ch === lname).length, real, playMin, ageDays: Math.floor((now - accT) / 864e5) });
      }
      if (op === 'report') { if (!v) return json({ ok: false }, 404); v.rep = v.rep || []; if (!v.rep.includes(lname) && v.ch !== lname) v.rep.push(lname); await this.ctx.storage.put('tube', idx); return json({ ok: true }); }
      if (op === 'del') { if (!v || (v.ch !== lname && !admin)) return json({ ok: false }, 403); await del(v); await this.ctx.storage.put('tube', idx); return json({ ok: true }); }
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
