// Remove test data (everything added after seeding) and keep the demo data.
//
//   npm run db:clean            -> preview only (changes nothing)
//   npm run db:clean -- --apply -> actually clean
//   ENV_FILE=.env.vercel ...    -> run against the live Atlas database
//
// The same cleanup is available to admins in the app under Admin -> Test data.
import "./_env";
import { cleanupTestData } from "../src/lib/cleanup";
import { getMongoClient } from "../src/lib/db";

const apply = process.argv.includes("--apply");

cleanupTestData(apply)
  .then(async (r) => {
    console.log(`${apply ? "CLEANED" : "PREVIEW (nothing changed)"} · demo data seeded at ${r.seededAt}\n`);
    console.log("Added after seeding (removed):");
    for (const [k, n] of Object.entries(r.added)) console.log(`  ${String(n).padStart(5)}  ${k}`);
    console.log("\nDemo data changed since seeding (put back):");
    for (const [k, n] of Object.entries(r.restored)) console.log(`  ${String(n).padStart(5)}  ${k}`);
    for (const d of r.details) console.log(`    ${d}`);
    console.log(`\nNow in the database: ${JSON.stringify(r.remaining)}`);
    if (!apply) console.log("\nRun again with --apply to clean.");
    await (await getMongoClient()).close();
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
