import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const databaseName = process.env.D1_DATABASE_NAME || "iptv-channels";
const migrationFile =
  process.argv[2] || "0001_create_channel_catalog.sql";
if (!/^\d{4}_[a-z0-9_-]+\.sql$/.test(migrationFile)) {
  throw new Error("Provide a migration filename from the migrations directory.");
}
const migrationPath = path.join(root, "migrations", migrationFile);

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
