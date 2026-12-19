import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const databaseName = process.env.D1_DATABASE_NAME || "iptv-channels";
const migrationPath = path.join(
  root,
  "migrations",
  "0001_create_channel_catalog.sql",
);

if (!/^[A-Za-z0-9_-]+$/.test(databaseName)) {
  throw new Error(
    "D1_DATABASE_NAME may contain only letters, numbers, underscores, and hyphens.",
  );
}

const command = process.platform === "win32" ? "npx.cmd" : "npx";
execFileSync(
  command,
  [
    "--yes",
    "wrangler@4",
    "d1",
    "execute",
    databaseName,
    "--remote",
    "--file",
    migrationPath,
  ],
  {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32",
  },
);
