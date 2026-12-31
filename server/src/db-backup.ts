import { Database } from "bun:sqlite";
import { backupDatabase, databasePath } from "./database";

using sqlite = new Database(databasePath(), { readonly: true });
console.log(`[db] backup saved: ${await backupDatabase(sqlite)}`);
