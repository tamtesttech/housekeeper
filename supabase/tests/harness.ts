/**
 * Test harness: runs our real migrations in an in-memory Postgres (PGlite)
 * with a minimal stand-in for Supabase's `auth` schema and roles, so
 * row-level security can be tested without a live Supabase project.
 */
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;

  create schema auth;
  create table auth.users (
    id uuid primary key,
    email text unique,
    created_at timestamptz not null default now()
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema auth to anon, authenticated;

  -- Mirror Supabase's default privileges, so tests catch missing REVOKEs.
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`;

export type TestUser = { id: string; email: string };

export async function createTestDb() {
  const db = new PGlite();
  await db.exec(SUPABASE_STUB);

  const dir = join(process.cwd(), "supabase/migrations");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(dir, file), "utf8"));
  }

  async function asAdmin() {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`);
  }

  return {
    db,
    asAdmin,

    async createUser(email: string): Promise<TestUser> {
      await asAdmin();
      const id = randomUUID();
      await db.query("insert into auth.users (id, email) values ($1, $2)", [id, email]);
      return { id, email };
    },

    /** Run a query as a signed-in user (RLS applies). */
    async as<T = Record<string, unknown>>(user: TestUser | null, sql: string, params: unknown[] = []) {
      await asAdmin();
      if (user) {
        await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user.id]);
        await db.exec("set role authenticated");
      } else {
        await db.exec("set role anon");
      }
      try {
        return (await db.query<T>(sql, params)).rows;
      } finally {
        await asAdmin();
      }
    },
  };
}
