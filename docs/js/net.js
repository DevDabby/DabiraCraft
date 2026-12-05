// WebSocket client
export class Net {
  constructor(handlers) {
    this.handlers = handlers;
    this.ws = null;
    this.id = null;
    this.name = 'player';
    this.connected = false;
    this.retry = 0;
    this.outbox = [];
  }

  connect(name) {
    this.name = name;
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = 'wss://dabiracraft.gtchitn.workers.dev/ws';
    this.ws = new WebSocket(url);

    this.ws.onopen = () => {
      this.connected = true;
      this.retry = 0;
      this.ws.send(JSON.stringify({ t: 'join', name: this.name }));
      for (const m of this.outbox.splice(0)) this.ws.send(m);
      this.handlers.onStatus && this.handlers.onStatus('connected');
    };

    this.ws.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      if (!msg || !msg.t) return;
      if (msg.t === 'init') this.id = msg.you;
      const fn = this.handlers['on' + msg.t.charAt(0).toUpperCase() + msg.t.slice(1)];
      if (fn) fn(msg);
    };

    this.ws.onclose = () => {
      this.connected = false;
      this.handlers.onStatus && this.handlers.onStatus('disconnected');
      const delay = Math.min(8000, 700 * ++this.retry);
      setTimeout(() => this.connect(this.name), delay);
    };
    this.ws.onerror = () => { try { this.ws.close(); } catch {} };
  }

  raw(obj) {
    const s = JSON.stringify(obj);
    if (this.connected && this.ws && this.ws.readyState === 1) this.ws.send(s);
    else if (this.outbox.length < 200) this.outbox.push(s);
  }

  sendMove(x, y, z, yaw, pitch) { this.raw({ t: 'move', x, y, z, yaw, pitch }); }
  sendEdit(x, y, z, id) { this.raw({ t: 'edit', x, y, z, id }); }
  sendChat(text) { this.raw({ t: 'chat', msg: text }); }
}
