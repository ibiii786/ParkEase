// Load .env.local (or .env) for scripts run outside Next.js.
for (const f of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(f);
    break;
  } catch {
    /* file missing: try the next */
  }
}
if (!process.env.MONGODB_URI) {
  console.error("MONGODB_URI is not set. Copy .env.example to .env.local and fill it in.");
  process.exit(1);
}
