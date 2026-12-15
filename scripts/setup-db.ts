// npm run db:setup -> create collections with validators and build all indexes. Never deletes data.
import "./_env";
import { getDb, getMongoClient } from "../src/lib/db";
import { ensureSchema } from "../src/lib/schema";

async function main() {
  const db = await getDb();
  await ensureSchema(db, (m) => console.log(m));
  console.log("Schema ready.");
  await (await getMongoClient()).close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
