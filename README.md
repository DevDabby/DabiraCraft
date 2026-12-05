# DabiraCraft on Cloudflare

This package contains the complete DabiraCraft client and a Cloudflare Worker + Durable Object server port. The single Durable Object named `dabiracraft-world` owns the shared multiplayer world and stores edited blocks, chests, operator list, time, and dragon status in Durable Object storage.

## Windows setup

1. Install Node.js LTS from https://nodejs.org/ if it is not installed.
2. Extract this entire folder.
3. Open Command Prompt in the extracted `cloudflare-dabiracraft` folder.
4. Run `npm install`.
5. Run `npx wrangler login` and approve the browser prompt.
6. Run `npx wrangler deploy`.

The public address will be `https://dabiracraft.<your-workers-subdomain>.workers.dev`.

## Notes

- The game world is shared by everyone using this deployment.
- The world data is persisted in Durable Object storage.
- The simulation runs while the Durable Object is active; Cloudflare can suspend idle objects, so the game clock/mob simulation should not be treated as a continuously advancing 24/7 world when nobody is connected. The public URL itself remains stable.
- This package uses one shared world/room. Do not create multiple deployments if you want everyone to join the same world.
- First deploy creates the Durable Object SQLite namespace migration.
