// Assemble les tâches planifiées Netlify (netlify/jobs → netlify/functions). Un assemblage dédié est
// nécessaire : « server-only » lève une erreur hors de Next.js, et l'alias « @/ » doit être résolu.
import { build } from "esbuild";

await build({
  entryPoints: ["netlify/jobs/planificateur.ts", "netlify/jobs/tache-background.ts"],
  outdir: "netlify/functions",
  outExtension: { ".js": ".mjs" },
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  tsconfig: "tsconfig.json",
  jsx: "automatic",
  alias: { "server-only": "./tests/server-only-stub.ts" },
  external: ["@prisma/client", "bullmq", "ioredis", "pino", "next", "next/*"],
  banner: { js: 'import { createRequire as __cr } from "node:module"; const require = __cr(import.meta.url);' },
  logLevel: "warning",
});
console.log("Tâches planifiées Netlify assemblées.");
