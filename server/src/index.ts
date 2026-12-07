import { serve } from "@hono/node-server";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.ts";
import { loadConfig, loadEnvFile, type Config } from "./config.ts";
import { createDbPool } from "./db.ts";

let config: Config;
try {
  loadEnvFile();
  config = loadConfig();
} catch (error) {
  console.error(`Can't start: ${(error as Error).message}`);
  process.exit(1);
}

const db = createDbPool(config.databaseUrl, config.databaseCaFile);
const app = createApp({ db, config, frontendDir: fileURLToPath(new URL("../../", import.meta.url)) });

const server = serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(`RefillMap is running at http://localhost:${info.port}`);
});

function shutdown() {
  server.close();
  db.end().finally(() => process.exit(0));
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
