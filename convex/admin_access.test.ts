import { convexTest } from "convex-test";
import { afterEach, describe, expect, it } from "vitest";
import { api } from "./_generated/api.js";
import schema from "./schema.ts";

const modules = import.meta.glob("./**/*.ts");
const previousAdminEmail = process.env.ADMIN_EMAIL;

afterEach(() => {
  if (previousAdminEmail === undefined) {
    delete process.env.ADMIN_EMAIL;
  } else {
    process.env.ADMIN_EMAIL = previousAdminEmail;
  }
});

describe("admin authorization", () => {
  it("denies destructive operations to unauthenticated callers", async () => {
    delete process.env.ADMIN_EMAIL;
    const t = convexTest(schema, modules);
    const categoryId = await t.run((ctx) =>
      ctx.db.insert("categories", {
        name: "News",
        icon: "newspaper",
        order: 1,
      }),
    );
    const channelId = await t.run((ctx) =>
      ctx.db.insert("channels", {
        name: "Example News",
        categoryId,
        streamUrl: "https://example.com/live.m3u8",
        logoColor: "bg-cyan-500",
        description: "",
        isLive: true,
        number: 1,
      }),
    );

    await expect(t.mutation(api.channels.removeAll, {})).rejects.toThrow(
      "Administrator access is required",
    );
    await expect(
      t.mutation(api.channels.remove, { id: channelId }),
    ).rejects.toThrow("Administrator access is required");

    expect(await t.run((ctx) => ctx.db.get(channelId))).not.toBeNull();
  });

  it("allows only the configured admin's verified email to write", async () => {
    process.env.ADMIN_EMAIL = "admin@example.com";
    const t = convexTest(schema, modules);
    const stranger = t.withIdentity({
      email: "stranger@example.com",
      emailVerified: true,
    });
    const unverified = t.withIdentity({
      email: "admin@example.com",
      emailVerified: false,
    });
    const admin = t.withIdentity({
      email: "ADMIN@example.com",
      emailVerified: true,
    });

    expect(await t.query(api.channels.isAdmin, {})).toBe(false);
    expect(await stranger.query(api.channels.isAdmin, {})).toBe(false);
    expect(await unverified.query(api.channels.isAdmin, {})).toBe(false);
    expect(await admin.query(api.channels.isAdmin, {})).toBe(true);

    await expect(
      stranger.mutation(api.categories.findOrCreate, {
        name: "News",
        icon: "newspaper",
      }),
    ).rejects.toThrow("Administrator access is required");

    await admin.mutation(api.categories.findOrCreate, {
      name: "News",
      icon: "newspaper",
    });
    await expect(
      admin.mutation(api.categories.create, {
        name: "Sports",
        icon: "trophy",
      }),
    ).resolves.toBeDefined();
  });
});
