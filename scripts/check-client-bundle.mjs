// Fails if any server-only secret name appears in the browser bundle.
// Run after `next build`.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const FORBIDDEN = ["SUPABASE_SERVICE_ROLE_KEY", "RESEND_API_KEY", "CRON_SECRET", "service_role"];
const root = ".next/static";
const hits = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (path.endsWith(".js")) {
      const text = readFileSync(path, "utf8");
      for (const word of FORBIDDEN) if (text.includes(word)) hits.push(`${path}: ${word}`);
      for (const [key, value] of Object.entries(process.env)) {
        if (FORBIDDEN.includes(key) && value && value.length > 8 && text.includes(value)) {
          hits.push(`${path}: value of ${key}`);
        }
      }
    }
  }
}

walk(root);
if (hits.length) {
  console.error("Server secrets found in client bundle:\n" + hits.join("\n"));
  process.exit(1);
}
console.log("Client bundle check passed: no server secrets found.");
