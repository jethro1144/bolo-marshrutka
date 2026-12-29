// How the browsers reach each other: straight (WebRTC). The public PeerJS service only introduces them by the number of the room.
//   on: ready(), join(id), leave(id), text(id, object), data(id, ArrayBuffer), fail(reason)
//   text(id, object) is sure to arrive and in order; data(id, bytes) is fast and may get lost. For a guest the host is always id 0.
import { Peer } from 'peerjs';
const NET = { debug: 0, config: { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] } }, PRE = 'bolo-marshrutka-1-';
export const newCode = () => String(10000 + crypto.getRandomValues(new Uint32Array(1))[0] % 90000);
export const cleanCode = (s) => String(s || '').replace(/\D/g, '').slice(0, 5);

// through the internet: the browsers talk straight to each other, the public PeerJS service only introduces them
export class PeerLink {
  constructor(code, on = {}) { this.code = code; this.on = on; this.C = new Map(); this.n = 0; this.gen = 0; this.peers = []; this.moves = true; }
  id(gen) { return PRE + this.code + (gen ? '-' + gen : ''); }
  // the host waits under the code of the room
  host(gen = 0) {
    this.isHost = true; const p = new Peer(this.id(gen), NET); this.peers.push(p); this.keep(p); p.on('open', () => { if (this.off) return; if (!this.up) { this.up = true; this.on.ready?.(); } }); p.on('connection', (c) => this.take(c, ++this.n));
    p.on('error', (e) => { if (this.off) return; if (e.type === 'unavailable-id') { p.destroy(); this.peers = this.peers.filter((x) => x !== p); if (gen === 0 && this.up) setTimeout(() => this.off || this.host(0), 5000); else if (!this.up) this.on.fail?.('taken'); } else if (!this.up && ['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) this.on.fail?.('service'); else if (e.type === 'browser-incompatible') this.on.fail?.('browser'); });
  }
  // the introduction service may drop an idle host: come back, so that friends can still find the room
  keep(p) { p.on('disconnected', () => { if (!this.off && !p.destroyed) setTimeout(() => { if (!this.off && !p.destroyed && p.disconnected) p.reconnect(); }, 1500); }); }
  join(gen = 0, wait = 14000) {
    this.isHost = false; for (const p of this.peers) p.destroy(); this.C.clear(); const p = new Peer(NET); this.peers = [p]; let done = false; const fail = (w) => { if (done || this.off) return; done = true; p.destroy(); this.on.fail?.(w); }, T = setTimeout(() => fail(this.found ? 'network' : 'service'), wait); this.keep(p); this.found = false;
    p.on('open', () => { this.found = true; const c = p.connect(this.id(gen), { reliable: true, serialization: 'raw' }); this.take(c, 0, () => { done = true; clearTimeout(T); this.on.ready?.(); }); }); p.on('error', (e) => { if (e.type === 'peer-unavailable') fail('room'); else if (e.type === 'browser-incompatible') fail('browser'); else if (!this.found) fail('service'); });
  }
  take(c, id, open) {
    c.on('open', () => {
      if (this.off) return c.close(); const f = c.peerConnection.createDataChannel('fast', { negotiated: true, id: 100, ordered: false, maxRetransmits: 0 }); f.binaryType = 'arraybuffer'; f.onmessage = (e) => this.on.data?.(id, e.data); this.C.set(id, { c, f }); open?.(); if (id) this.on.join?.(id);
      c.on('data', (d) => { if (typeof d !== 'string' || d.length > 200000) return; let o; try { o = JSON.parse(d); } catch { return; } if (o && typeof o === 'object') this.on.text?.(id, o); });
    }); const gone = () => { if (this.C.get(id)?.c === c) { this.C.delete(id); if (!this.off) this.on.leave?.(id); } }; c.on('close', gone); c.on('error', () => {}); c.on('iceStateChanged', (s) => { if (s === 'failed' || s === 'closed') gone(); });
  }
  text(id, o) { const x = this.C.get(id); if (x && x.c.open) x.c.send(JSON.stringify(o)); }
  data(id, b) { const f = this.C.get(id)?.f; if (f && f.readyState === 'open' && f.bufferedAmount < 60000) f.send(b); }
  drop(id) { const x = this.C.get(id); this.C.delete(id); if (x) setTimeout(() => x.c.close(), 300); }
  close() { this.off = true; for (const [, x] of this.C) x.c.close(); for (const p of this.peers) p.destroy(); this.C.clear(); }
}
