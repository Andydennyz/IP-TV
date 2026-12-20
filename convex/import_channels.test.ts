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

describe("channels.bulkCreate", () => {
  it("appends channels after the current maximum and skips duplicate stream URLs", async () => {
    process.env.ADMIN_EMAIL = "admin@example.com";
    const t = convexTest(schema, modules);
    const admin = t.withIdentity({
      email: "admin@example.com",
      emailVerified: true,
    });
    const categoryId = await t.run((ctx) =>
      ctx.db.insert("categories", {
        name: "Kenya",
        icon: "Tv",
        order: 1,
      }),
    );
    await t.run((ctx) =>
      ctx.db.insert("channels", {
        name: "Existing channel",
        categoryId,
        streamUrl: "https://example.com/existing.m3u8",
        logoColor: "bg-cyan-500",
        description: "",
        isLive: true,
        number: 12500,
      }),
    );

    const result = await admin.mutation(api.channels.bulkCreate, {
      channels: [
        {
          name: "Kenya News",
          categoryId,
          streamUrl: "https://example.com/kenya.m3u8",
          logoColor: "bg-green-500",
          description: "Kenya",
          isLive: true,
          number: 10001,
        },
        {
          name: "Kenya News duplicate",
          categoryId,
          streamUrl: "https://example.com/kenya.m3u8",
          logoColor: "bg-green-500",
          description: "Kenya",
          isLive: true,
        },
        {
          name: "Africa News",
          categoryId,
          streamUrl: "https://example.com/africa.m3u8",
          logoColor: "bg-blue-500",
          description: "Africa",
          isLive: true,
        },
      ],
    });

    expect(result.created).toBe(2);
    expect(result.skipped).toBe(1);
    expect(result.channels.map((channel) => channel.number)).toEqual([
      12501, 12501, 12502,
    ]);
    expect(result.channels[0]?._id).toBe(result.channels[1]?._id);
  });
});
