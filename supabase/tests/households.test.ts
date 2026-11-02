import { beforeEach, describe, expect, it } from "vitest";
import { createHash, randomBytes } from "node:crypto";
import { createTestDb, type TestUser } from "./harness";

type Db = Awaited<ReturnType<typeof createTestDb>>;

const newToken = () => {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: createHash("sha256").update(token).digest("hex") };
};

let t: Db;
let alice: TestUser; // creator
let bob: TestUser; // invited member
let eve: TestUser; // outsider
let householdId: string;

async function createHousehold(user: TestUser, name = "Flat 4B") {
  const [row] = await t.as<{ id: string }>(user, "select public.create_household($1, $2) as id", [name, "Name"]);
  return row.id;
}

async function invite(by: TestUser, hid: string, email: string) {
  const { token, hash } = newToken();
  await t.as(by, "select public.create_invite($1, $2, $3)", [hid, email, hash]);
  return { token, hash };
}

beforeEach(async () => {
  t = await createTestDb();
  alice = await t.createUser("alice@example.com");
  bob = await t.createUser("bob@example.com");
  eve = await t.createUser("eve@example.com");
  householdId = await createHousehold(alice);
});

describe("household creation", () => {
  it("makes the creator an active creator member and sets their name", async () => {
    const members = await t.as(alice, "select user_id, role, status from household_members");
    expect(members).toEqual([{ user_id: alice.id, role: "creator", status: "active" }]);
    const [profile] = await t.as(alice, "select display_name from profiles where id = $1", [alice.id]);
    expect(profile).toEqual({ display_name: "Name" });
  });

  it("allows only one household per user", async () => {
    await expect(createHousehold(alice, "Second")).rejects.toThrow(/already belong/);
  });

  it("creates a profile for every new user", async () => {
    await t.asAdmin();
    const rows = (await t.db.query("select count(*)::int as n from profiles")).rows;
    expect(rows).toEqual([{ n: 3 }]);
  });
});

describe("row-level security: outsiders", () => {
  it("cannot see another household's data", async () => {
    await invite(alice, householdId, "someone@example.com");
    expect(await t.as(eve, "select * from households")).toEqual([]);
    expect(await t.as(eve, "select * from household_members")).toEqual([]);
    expect(await t.as(eve, "select * from invites")).toEqual([]);
    expect(await t.as(eve, "select * from profiles where id = $1", [alice.id])).toEqual([]);
  });

  it("cannot see anything when signed out", async () => {
    for (const table of ["households", "household_members", "invites", "profiles"]) {
      await expect(t.as(null, `select * from ${table}`)).rejects.toThrow(/permission denied/);
    }
  });

  it("cannot write to tables directly", async () => {
    await expect(
      t.as(eve, "insert into household_members (household_id, user_id, role) values ($1, $2, 'member')", [
        householdId,
        eve.id,
      ]),
    ).rejects.toThrow(/permission denied/);
    await expect(t.as(eve, "insert into households (name) values ('x')")).rejects.toThrow(/permission denied/);
    await expect(t.as(eve, "delete from households")).rejects.toThrow(/permission denied/);
    // Updates they are allowed to attempt affect no rows outside their household.
    await t.as(eve, "update households set name = 'hacked'");
    await t.as(eve, "update profiles set display_name = 'hacked' where id = $1", [alice.id]);
    const [h] = await t.as(alice, "select name from households");
    expect(h).toEqual({ name: "Flat 4B" });
    const [p] = await t.as(alice, "select display_name from profiles where id = $1", [alice.id]);
    expect(p).toEqual({ display_name: "Name" });
  });

  it("cannot invite, remove or delete in someone else's household", async () => {
    await expect(invite(eve, householdId, "x@example.com")).rejects.toThrow(/Only the person/);
    await expect(t.as(eve, "select public.remove_member($1, $2)", [householdId, alice.id])).rejects.toThrow(
      /Only the person/,
    );
    await expect(t.as(eve, "select public.delete_household($1)", [householdId])).rejects.toThrow(/Only the person/);
  });
});

describe("invites", () => {
  it("lets the invited person join, once", async () => {
    const { hash } = await invite(alice, householdId, "Bob@Example.com ");
    const [info] = await t.as(null, "select * from public.get_invite($1)", [hash]);
    expect(info).toMatchObject({ household_name: "Flat 4B", email: "bob@example.com", status: "valid" });

    await t.as(bob, "select public.accept_invite($1, 'Bob')", [hash]);
    const members = await t.as(bob, "select user_id, role from household_members order by joined_at");
    expect(members).toEqual([
      { user_id: alice.id, role: "creator" },
      { user_id: bob.id, role: "member" },
    ]);
    // Bob and Alice can now see each other's names.
    expect(await t.as(bob, "select display_name from profiles order by display_name")).toEqual([
      { display_name: "Bob" },
      { display_name: "Name" },
    ]);

    await expect(t.as(bob, "select public.accept_invite($1, '')", [hash])).rejects.toThrow(/already been used/);
  });

  it("stores only a hash of the token", async () => {
    const { token, hash } = await invite(alice, householdId, "bob@example.com");
    const [row] = await t.as<{ token_hash: string }>(alice, "select token_hash from invites");
    expect(row.token_hash).toBe(hash);
    expect(row.token_hash).not.toContain(token);
  });

  it("cannot be used by a different email address", async () => {
    const { hash } = await invite(alice, householdId, "bob@example.com");
    await expect(t.as(eve, "select public.accept_invite($1, '')", [hash])).rejects.toThrow(
      /sent to bob@example.com/,
    );
  });

  it("cannot be used after expiry", async () => {
    const { hash } = await invite(alice, householdId, "bob@example.com");
    await t.asAdmin();
    await t.db.query("update invites set expires_at = now() - interval '1 minute'");
    await expect(t.as(bob, "select public.accept_invite($1, '')", [hash])).rejects.toThrow(/expired/);
    const [info] = await t.as(null, "select status from public.get_invite($1)", [hash]);
    expect(info).toEqual({ status: "expired" });
  });

  it("cannot be used after being cancelled or replaced", async () => {
    const first = await invite(alice, householdId, "bob@example.com");
    const second = await invite(alice, householdId, "bob@example.com");
    await expect(t.as(bob, "select public.accept_invite($1, '')", [first.hash])).rejects.toThrow(/cancelled/);

    const [{ id }] = await t.as<{ id: string }>(alice, "select id from invites where token_hash = $1", [
      second.hash,
    ]);
    await t.as(alice, "select public.revoke_invite($1)", [id]);
    await expect(t.as(bob, "select public.accept_invite($1, '')", [second.hash])).rejects.toThrow(/cancelled/);
  });

  it("rejects an unknown token", async () => {
    await expect(t.as(bob, "select public.accept_invite($1, '')", ["0".repeat(64)])).rejects.toThrow(/not valid/);
    expect(await t.as(null, "select * from public.get_invite($1)", ["0".repeat(64)])).toEqual([]);
  });

  it("is only visible to the creator", async () => {
    const { hash } = await invite(alice, householdId, "bob@example.com");
    await t.as(bob, "select public.accept_invite($1, '')", [hash]);
    await invite(alice, householdId, "carol@example.com");
    expect(await t.as(bob, "select * from invites")).toEqual([]);
    expect((await t.as(alice, "select * from invites")).length).toBe(2);
  });

  it("cannot invite someone already in the household", async () => {
    await expect(invite(alice, householdId, "alice@example.com")).rejects.toThrow(/already in your household/);
  });

  it("does not let a member of another household join a second one", async () => {
    await createHousehold(eve, "Eve's place");
    const { hash } = await invite(alice, householdId, "eve@example.com");
    await expect(t.as(eve, "select public.accept_invite($1, '')", [hash])).rejects.toThrow(/already belong/);
  });
});

describe("removing members", () => {
  beforeEach(async () => {
    const { hash } = await invite(alice, householdId, "bob@example.com");
    await t.as(bob, "select public.accept_invite($1, 'Bob')", [hash]);
  });

  it("revokes access immediately but keeps the membership record", async () => {
    expect((await t.as(bob, "select * from households")).length).toBe(1);
    await t.as(alice, "select public.remove_member($1, $2)", [householdId, bob.id]);

    expect(await t.as(bob, "select * from households")).toEqual([]);
    expect(await t.as(bob, "select * from household_members")).toEqual([]);
    const [row] = await t.as(alice, "select status from household_members where user_id = $1", [bob.id]);
    expect(row).toEqual({ status: "removed" });
    // Alice can still see Bob's name for history.
    expect(await t.as(alice, "select display_name from profiles where id = $1", [bob.id])).toEqual([
      { display_name: "Bob" },
    ]);
  });

  it("can only be done by the creator, and not to themselves", async () => {
    await expect(t.as(bob, "select public.remove_member($1, $2)", [householdId, alice.id])).rejects.toThrow(
      /Only the person/,
    );
    await expect(t.as(alice, "select public.remove_member($1, $2)", [householdId, alice.id])).rejects.toThrow(
      /remove yourself/,
    );
  });

  it("lets a removed member be invited back", async () => {
    await t.as(alice, "select public.remove_member($1, $2)", [householdId, bob.id]);
    const { hash } = await invite(alice, householdId, "bob@example.com");
    await t.as(bob, "select public.accept_invite($1, '')", [hash]);
    const [row] = await t.as(bob, "select status from household_members where user_id = $1", [bob.id]);
    expect(row).toEqual({ status: "active" });
  });

  it("frees the removed member to create their own household", async () => {
    await t.as(alice, "select public.remove_member($1, $2)", [householdId, bob.id]);
    await expect(createHousehold(bob, "Bob's new place")).resolves.toBeTruthy();
  });
});

describe("household settings", () => {
  beforeEach(async () => {
    const { hash } = await invite(alice, householdId, "bob@example.com");
    await t.as(bob, "select public.accept_invite($1, 'Bob')", [hash]);
  });

  it("only the creator can rename the household", async () => {
    await t.as(bob, "update households set name = 'Bob was here'");
    expect(await t.as(alice, "select name from households")).toEqual([{ name: "Flat 4B" }]);
    await t.as(alice, "update households set name = 'Flat 5C'");
    expect(await t.as(bob, "select name from households")).toEqual([{ name: "Flat 5C" }]);
  });

  it("members cannot change protected columns", async () => {
    await expect(t.as(alice, "update households set created_by = $1", [bob.id])).rejects.toThrow(
      /permission denied/,
    );
    await expect(t.as(bob, "update profiles set id = gen_random_uuid() where id = $1", [bob.id])).rejects.toThrow(
      /permission denied/,
    );
  });

  it("only the creator can delete the household, which removes everything", async () => {
    await expect(t.as(bob, "select public.delete_household($1)", [householdId])).rejects.toThrow(/Only the person/);
    await t.as(alice, "select public.delete_household($1)", [householdId]);
    await t.asAdmin();
    expect((await t.db.query("select count(*)::int as n from household_members")).rows).toEqual([{ n: 0 }]);
  });
});

describe("function permissions", () => {
  it("signed-out visitors can only look up an invite", async () => {
    await expect(t.as(null, "select public.create_household('x', 'y')")).rejects.toThrow(/permission denied/);
    await expect(t.as(null, "select public.accept_invite('x', 'y')")).rejects.toThrow(/permission denied/);
    await expect(t.as(null, "select private.is_member(gen_random_uuid())")).rejects.toThrow(/permission denied/);
  });
});
