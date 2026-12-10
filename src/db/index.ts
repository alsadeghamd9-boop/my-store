import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

/**
 * The pool-based driver (not the HTTP one) is required: the store creates the
 * schema and saves orders inside transactions, and the HTTP driver has none.
 */
export const pool = new Pool({ connectionString: process.env.DATABASE_URL! });

export const db = drizzle(pool, { schema });
