import fs from "fs";
import path from "path";
import { neon } from "@neondatabase/serverless";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let val = trimmed.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function main() {
  loadEnvLocal();
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("ERROR: DATABASE_URL is not set in environment or .env.local");
    process.exit(1);
  }

  const schemaPath = path.join(process.cwd(), "src", "db", "schema.sql");
  const sqlContent = fs.readFileSync(schemaPath, "utf8");
  const sql = neon(databaseUrl);

  // Split statements cleanly while stripping full-line comments
  const cleaned = sqlContent
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n");

  const statements = cleaned
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);

  console.log(`Executing ${statements.length} schema statements on Neon Postgres...`);

  for (let i = 0; i < statements.length; i++) {
    await sql.query(statements[i]);
  }

  console.log("Sqrlnk database schema initialized successfully.");
}

main().catch((err) => {
  console.error("Failed to initialize database:", err);
  process.exit(1);
});
