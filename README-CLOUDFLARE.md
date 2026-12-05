# DabiraCraft Cloudflare Durable Object build (experimental)

This build serves the game from Workers static assets and runs the multiplayer server in one SQLite-backed Durable Object. The world edit/chest/operator save is stored in Durable Object SQLite storage rather than a local `world.json` file. The original Colab notebook is not modified.

## Important limitations

- This targets the Cloudflare Workers Free plan, not Containers.
- The game loop runs at 200 ms only while at least one player or the console is connected. When everyone leaves, it saves the world and stops the loop so the Durable Object can hibernate. The public link remains available and wakes the game when someone joins.
- Movement updates are throttled to 200 ms (5 updates/sec) to reduce WebSocket request usage.
- Cloudflare can restart an instance. Saved block edits, chests, operator list, game rules, and dragon-defeated state are restored; transient mobs, projectiles, dropped items, and online players are recreated.
- After the first deploy, configure the console key as a Worker secret with `npx wrangler secret put CONSOLE_KEY`, then deploy again. Keep it private.
- This is an initial migration and must pass local and live testing before it is treated as production-ready.

## Deploy

1. Install Node.js 22+ and Docker is NOT required for this Durable Object build.
2. Run `npm install`.
3. Run `npx wrangler login` (or configure a Cloudflare API token privately in your terminal environment).
4. Run `npx wrangler deploy` for the first deployment.
5. Run `npx wrangler secret put CONSOLE_KEY` and enter a long random password.
6. Run `npx wrangler deploy` again to apply the secret.
7. The public address will be `https://dabiracraft.<your-workers-subdomain>.workers.dev` if `workers.dev` is enabled for the account.

Do not paste API tokens or console passwords into chat.

## Free-plan traffic estimate

The browser sends position updates every 200 ms (5 per second) while connected. Cloudflare counts incoming WebSocket messages at a 20:1 ratio for request billing. At continuous play, that is about 21,600 billed requests per player per day for movement alone; three players would use about 64,800 of the 100,000 daily Durable Object request allowance. Normal play is usually much shorter than 24 hours, but monitor usage if many players are online.
