// Load .env.local (or .env) for scripts run outside Next.js.
// ENV_FILE=.env.vercel npm run seed -> run a script against the production database.
for (const f of [process.env.ENV_FILE, ".env.local", ".env"].filter(Boolean) as string[]) {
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
