import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const snapshotPath = process.argv[2];
const databaseName = process.env.D1_DATABASE_NAME || "iptv-channels";
const migrationPath = path.join(
  root,
  "migrations",
  "0001_create_channel_catalog.sql",
);
const catalogId = randomUUID();
const batchSize = 250;

if (!snapshotPath) {
  throw new Error(
    "Pass the downloaded catalog snapshot: npm run d1:import -- ./iptv-channel-catalog.json",
  );
}
if (!/^[A-Za-z0-9_-]+$/.test(databaseName)) {
  throw new Error(
    "D1_DATABASE_NAME may contain only letters, numbers, underscores, and hyphens.",
  );
}

function sqlValue(value) {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "boolean") return value ? "1" : "0";
  if (typeof value === "number") {
    if (!Number.isFinite(value))
      throw new Error("Catalog contains a non-finite number.");
    return String(value);
  }
  return `'${String(value).replaceAll("'", "''")}'`;
}

function validateChannel(channel, index) {
  const required = [
    "id",
    "categoryId",
    "categoryName",
    "name",
    "streamUrl",
    "logoColor",
    "description",
  ];
  for (const field of required) {
    if (typeof channel[field] !== "string" || channel[field].length === 0) {
      throw new Error(`Channel ${index + 1} has an invalid ${field}.`);
    }
  }
  if (
    typeof channel.isLive !== "boolean" ||
    !Number.isInteger(channel.number)
  ) {
    throw new Error(
      `Channel ${index + 1} has an invalid live status or channel number.`,
    );
  }
  for (const field of ["sourceId", "logoUrl"]) {
    if (channel[field] != null && typeof channel[field] !== "string") {
      throw new Error(`Channel ${index + 1} has an invalid ${field}.`);
    }
  }
}

function runWrangler(args) {
  const command = process.platform === "win32" ? "npx.cmd" : "npx";
  execFileSync(command, ["--yes", "wrangler@4", ...args], {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
}

const snapshot = JSON.parse(await readFile(path.resolve(snapshotPath), "utf8"));
if (!Array.isArray(snapshot.channels) || snapshot.channels.length === 0) {
  throw new Error("The catalog snapshot does not contain any channels.");
}
snapshot.channels.forEach(validateChannel);

const ids = new Set(snapshot.channels.map((channel) => channel.id));
if (ids.size !== snapshot.channels.length) {
  throw new Error("The catalog snapshot contains duplicate channel IDs.");
}

const tempDir = await mkdtemp(path.join(os.tmpdir(), "iptv-d1-import-"));
const executeFile = (file) =>
  runWrangler(["d1", "execute", databaseName, "--remote", "--file", file]);

try {
  const migrationFile = path.join(tempDir, "migration.sql");
  await writeFile(migrationFile, await readFile(migrationPath, "utf8"));
  executeFile(migrationFile);

  const copyFile = path.join(tempDir, "copy-active-catalog.sql");
  await writeFile(
    copyFile,
    `INSERT INTO channels (
      catalog_id, id, category_id, category_name, name, stream_url,
      logo_color, description, is_live, number, source_id, logo_url
    )
    SELECT
      ${sqlValue(catalogId)}, id, category_id, category_name, name, stream_url,
      logo_color, description, is_live, number, source_id, logo_url
    FROM channels
    WHERE catalog_id = (
      SELECT value FROM catalog_metadata WHERE key = 'active_catalog_id'
    );`,
  );
  executeFile(copyFile);
  console.log("Copied the active catalog into the new catalog version.");

  for (let offset = 0; offset < snapshot.channels.length; offset += batchSize) {
    const batch = snapshot.channels.slice(offset, offset + batchSize);
    const values = batch.map((channel) =>
      [
        catalogId,
        channel.id,
        channel.categoryId,
        channel.categoryName,
        channel.name,
        channel.streamUrl,
        channel.logoColor,
        channel.description,
        channel.isLive,
        channel.number,
        channel.sourceId,
        channel.logoUrl,
      ]
        .map(sqlValue)
        .join(", "),
    );
    const sql = `INSERT INTO channels (
      catalog_id, id, category_id, category_name, name, stream_url,
      logo_color, description, is_live, number, source_id, logo_url
    ) VALUES ${values.map((row) => `(${row})`).join(", ")}
    ON CONFLICT(catalog_id, id) DO NOTHING;`;
    const batchFile = path.join(tempDir, `batch-${offset}.sql`);
    await writeFile(batchFile, sql);
    executeFile(batchFile);
    console.log(
      `Imported ${Math.min(offset + batch.length, snapshot.channels.length)} / ${snapshot.channels.length}`,
    );
  }

  const activateFile = path.join(tempDir, "activate.sql");
  await writeFile(
    activateFile,
    `INSERT INTO catalog_metadata (key, value)
VALUES ('active_catalog_id', ${sqlValue(catalogId)})
ON CONFLICT(key) DO UPDATE SET value = excluded.value;`,
  );
  executeFile(activateFile);
  console.log(
    `Activated merged catalog ${catalogId} with existing channels preserved and ${snapshot.channels.length} imported channel records.`,
  );

  const cleanupFile = path.join(tempDir, "cleanup-old-catalogs.sql");
  await writeFile(
    cleanupFile,
    `DELETE FROM channels WHERE catalog_id <> ${sqlValue(catalogId)};`,
  );
  executeFile(cleanupFile);
  console.log("Removed superseded catalog versions.");
} finally {
  await rm(tempDir, { recursive: true, force: true });
}
