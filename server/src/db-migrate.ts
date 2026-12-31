import { databasePath, openDatabase } from "./database";

const sqlite = await openDatabase({ backup: true });
sqlite.close();
console.log(`[db] migrations complete: ${databasePath()}`);
