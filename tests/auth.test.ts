import { describe, expect, it } from "vitest";
import { currentUser, endAuthSession, hashPassword, startAuthSession, verifyPassword } from "@/lib/auth";
import { createMemoryStore } from "@/lib/db/memory-store";

describe("accounts", () => {
  it("verifies only the right password and never stores it", async () => {
    const stored = await hashPassword("test-password-1");
    expect(stored).not.toContain("test-password-1");
    expect(await verifyPassword("test-password-1", stored)).toBe(true);
    expect(await verifyPassword("test-password-2", stored)).toBe(false);
  });

  it("refuses a second account for the same email", async () => {
    const store = createMemoryStore();
    expect(await store.createUser("a@example.test", "x:y")).toBe(true);
    expect(await store.createUser("a@example.test", "x:z")).toBe(false);
  });

  it("recognises a session until sign-out", async () => {
    const store = createMemoryStore();
    const url = "http://localhost/api/auth";
    const cookie = (await startAuthSession(new Request(url), store, "a@example.test")).split(";")[0];
    const request = new Request(url, { headers: { cookie } });

    expect(await currentUser(request, store)).toBe("a@example.test");
    await endAuthSession(request, store);
    expect(await currentUser(request, store)).toBeNull();
  });
});

describe("account deletion", () => {
  it("removes the user and signs them out", async () => {
    const store = createMemoryStore();
    const url = "http://localhost/api/auth";
    await store.createUser("a@example.test", "x:y");
    const cookie = (await startAuthSession(new Request(url), store, "a@example.test")).split(";")[0];

    await store.deleteUser("a@example.test");
    expect(await currentUser(new Request(url, { headers: { cookie } }), store)).toBeNull();
    expect(await store.getPasswordHash("a@example.test")).toBeNull();
  });
});
