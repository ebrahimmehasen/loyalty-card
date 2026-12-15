import { afterAll, beforeAll, beforeEach, describe, test } from "vitest";
import { assertFails, assertSucceeds, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { as, createEnv, type Persona } from "./setup";

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await createEnv();
});
afterAll(async () => {
  await env.cleanup();
});
beforeEach(async () => {
  await env.clearStorage();
});

const ALL: (Persona | "anon")[] = ["anon", "customer", "otherCustomer", "managerA1", "ownerA", "ownerB", "admin"];
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const upload = (who: Persona | "anon", path: string, contentType = "image/png", data: Uint8Array = PNG) =>
  Promise.resolve(as(env, who).storage().ref(path).put(data, { contentType }));

function matrix(name: string, allowed: (Persona | "anon")[], path: string) {
  describe(name, () => {
    for (const who of ALL) {
      const ok = allowed.includes(who);
      test(`${who} → ${ok ? "allowed" : "denied"}`, async () => {
        if (ok) await assertSucceeds(upload(who, path));
        else await assertFails(upload(who, path));
      });
    }
  });
}

describe("storage", () => {
  matrix("upload avatar for cust1", ["customer"], "users/cust1/avatar.jpg");
  matrix("upload brandA logo", ["ownerA", "admin"], "brands/brandA/logo.png");
  matrix("upload menu image for A1", ["managerA1", "ownerA", "admin"], "brands/brandA/menu/branchA1/latte.png");
  matrix("upload menu image for A2", ["ownerA", "admin"], "brands/brandA/menu/branchA2/latte.png");
  matrix("upload campaign image", ["admin"], "campaigns/banner.png");

  test("non-image rejected", async () => {
    await assertFails(upload("customer", "users/cust1/avatar.jpg", "application/pdf"));
  });

  test("image over 5MB rejected", async () => {
    await assertFails(upload("customer", "users/cust1/avatar.jpg", "image/jpeg", new Uint8Array(5 * 1024 * 1024 + 1)));
  });

  test("manager cannot write under another brand using own branchId", async () => {
    await assertFails(upload("managerA1", "brands/brandB/menu/branchA1/x.png"));
  });

  test("brand logos are public", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await ctx.storage().ref("brands/brandA/logo.png").put(PNG, { contentType: "image/png" });
    });
    await assertSucceeds(as(env, "anon").storage().ref("brands/brandA/logo.png").getMetadata());
  });

  test("avatars need login", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await ctx.storage().ref("users/cust1/avatar.jpg").put(PNG, { contentType: "image/png" });
    });
    await assertFails(as(env, "anon").storage().ref("users/cust1/avatar.jpg").getMetadata());
    await assertSucceeds(as(env, "otherCustomer").storage().ref("users/cust1/avatar.jpg").getMetadata());
  });
});
