// npm run dev:db -> a local MongoDB replica set (needed for transactions) on port 27017,
// for working offline without Atlas. Data is kept in memory and lost when you stop it.
import { MongoMemoryReplSet } from "mongodb-memory-server";

const rs = await MongoMemoryReplSet.create({
  replSet: { count: 1, name: "rs0", storageEngine: "wiredTiger" },
  instanceOpts: [{ port: Number(process.env.DEV_DB_PORT) || 27017 }],
});
console.log(`Local MongoDB replica set ready.\nPut this in .env.local:\nMONGODB_URI=${rs.getUri()}`);
console.log("Press Ctrl+C to stop.");
const stop = async () => { await rs.stop(); process.exit(0); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
