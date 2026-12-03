import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { access, constants, mkdir } from "node:fs/promises";
import { assertRequiredConfig, BUILD_VERSION, photoDir, PORT } from "./config.ts";
import { closeDb } from "./db/client.ts";
import { installShutdownHandlers } from "./shutdown.ts";

// Before listening: missing configuration is an operator error and should be
// loud. Connectivity is deliberately not checked here.
assertRequiredConfig();

// Said at boot and not fatal: an unwritable photo volume should cost the photos,
// not the itineraries. Uploads will fail until it is fixed, and this is why.
mkdir(photoDir(), { recursive: true })
  .then(() => access(photoDir(), constants.W_OK))
  .catch((error: unknown) => console.error(`photo directory ${photoDir()} is not writable: ${String(error)}`));

// Present in the image, absent when running from source.
const staticRoot = process.env.NODE_ENV === "production" ? "./dist/public" : undefined;

const server = serve({ fetch: createApp({ staticRoot }).fetch, port: PORT }, (info) => {
  console.log(`triptrack ${BUILD_VERSION} listening on :${info.port}`);
});

installShutdownHandlers(server, { cleanup: closeDb });
