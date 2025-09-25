import { config } from "dotenv";
import { drizzle } from 'drizzle-orm/neon-http';
import { neon } from '@neondatabase/serverless';
import * as schema from './schema';

// Only load dotenv on server side
if (typeof window === 'undefined') {
  config({ path: ".env.local" });
}

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required');
}

// Create the connection
const sql = neon(process.env.DATABASE_URL);

// Initialize drizzle with schema for type safety and relations
export const db = drizzle({ client: sql, schema });

// Re-export schema for convenience
export * from './schema';