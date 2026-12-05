import { initializeGame, connectGameSocket, gameHealth, runConsoleCommand, getConsoleKey } from './game.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/ws' || url.pathname === '/health' || url.pathname === '/seed' || url.pathname === '/api/command') {
      const id = env.GAME_ROOM.idFromName('dabiracraft-world');
      return env.GAME_ROOM.get(id).fetch(request);
    }
    return env.ASSETS.fetch(request);
  }
};

export class GameRoom {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }

  async fetch(request) {
    await initializeGame(this.ctx.storage);
    const url = new URL(request.url);

    if (url.pathname === '/health') {
      return Response.json(await gameHealth(), { headers: { 'cache-control': 'no-store' } });
    }
    if (url.pathname === '/seed') {
      return Response.json({ seed: 1337 }, { headers: { 'cache-control': 'no-store' } });
    }
    if (url.pathname === '/api/command' && request.method === 'POST') {
      let body = {};
      try { body = await request.json(); } catch {}
      if (body.key !== getConsoleKey()) {
        return Response.json({ ok: false, lines: ['wrong console key'] });
      }
      return Response.json({ ok: true, lines: await runConsoleCommand(body.cmd) });
    }
    if (url.pathname === '/ws' && request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      server.accept();
      const socket = {
        get readyState() { return server.readyState; },
        send(data) { server.send(data); },
        close(code, reason) { try { server.close(code, reason); } catch {} },
        on(type, callback) {
          if (type === 'message') server.addEventListener('message', event => {
            const raw = typeof event.data === 'string' ? event.data : String(event.data);
            callback({ length: raw.length, toString: () => raw });
          });
          else if (type === 'close') server.addEventListener('close', callback);
          else if (type === 'error') server.addEventListener('error', callback);
        }
      };
      connectGameSocket(socket);
      return new Response(null, { status: 101, webSocket: client });
    }
    return new Response('Not found', { status: 404 });
  }
}
