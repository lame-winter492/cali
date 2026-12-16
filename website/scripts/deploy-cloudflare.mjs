// Builds and deploys the Cali site to Cloudflare Pages.
import { execSync } from "child_process";
import path from "path";
import { fileURLToPath } from "url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE_ORIGIN = process.env.VITE_SITE_ORIGIN;
if (!SITE_ORIGIN) throw new Error("Set VITE_SITE_ORIGIN to the Cali website URL before deploying.");

const run = (cmd, env = {}) =>
  execSync(cmd, { cwd: rootDir, stdio: "inherit", env: { ...process.env, ...env } });

run("npm run build", { SITE_BASE: "/", VITE_SITE_ORIGIN: SITE_ORIGIN });
run("npx --yes wrangler@3 pages deploy dist --project-name cali-launcher --branch main --commit-dirty=true", {
  WRANGLER_HIDE_BANNER: "true",
});
