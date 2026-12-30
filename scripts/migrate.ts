import { connect } from "../src/db/connect";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const { migrate, close } = connect(url, 1);
await migrate();
await close();
console.log("Migrations are up to date.");
