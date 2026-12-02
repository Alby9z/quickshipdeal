// Utilisé par scripts/vercel-build.sh : affiche les variables DATABASE_URL / DIRECT_URL / DB_ISOLATED_PREVIEW
// à exporter pour Prisma (migrations), au format shell. Ne journalise jamais les URL.
import { resolveDatabaseUrls } from "../src/lib/db-url";

const r = resolveDatabaseUrls();
const q = (v: string | undefined) => `'${(v ?? "").replace(/'/g, "'\\''")}'`;
process.stdout.write(`export DATABASE_URL=${q(r.owner)}\nexport DIRECT_URL=${q(r.direct)}\nexport DB_ISOLATED_PREVIEW=${r.isolatedPreview ? 1 : 0}\n`);
