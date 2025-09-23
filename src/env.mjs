// src/env.mjs
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
export default process.env;
