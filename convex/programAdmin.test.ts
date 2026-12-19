import { convexTest } from "convex-test";
import { afterEach, describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";
import { modules } from "./test.setup";

const previousAdminEmail = process.env.ADMIN_EMAIL;

afterEach(() => {
  if (previousAdminEmail === undefined) {
    delete process.env.ADMIN_EMAIL;
  } else {
    process.env.ADMIN_EMAIL = previousAdminEmail;
  }
});

async function setup() {
  process.env.ADMIN_EMAIL = "admin@example.com";
  const t = convexTest(schema, modules);
  const channelId = await t.run(async (ctx) => {
    const categoryId = await ctx.db.insert("categories", { name: "News", icon: "N", order: 0 });
    return await ctx.db.insert("channels", {
      name: "News 1",
      categoryId,
      streamUrl: "https://example.com/s.m3u8",
      logoColor: "bg-cyan-500",
      description: "",
      isLive: true,
      number: 1,
    });
  });
  return {
    t,
    admin: t.withIdentity({
      name: "Admin",
      email: "admin@example.com",
      emailVerified: true,
    }),
    channelId,
  };
}

const base = {
  title: "Evening News",
  description: "Headlines",
  genre: "News",
  startTime: "2026-11-24T18:00:00.000Z",
  endTime: "2026-11-24T19:00:00.000Z",
};

describe("programAdmin", () => {
  it("creates a program and lists it while it is upcoming", async () => {
    const { admin, channelId } = await setup();
    await admin.mutation(api.programAdmin.create, { channelId, ...base, title: "  Evening News  " });
    const res = await admin.query(api.programAdmin.list, {
      paginationOpts: { numItems: 10, cursor: null },
      now: "2026-11-24T17:00:00.000Z",
    });
    expect(res.page).toHaveLength(1);
    expect(res.page[0]?.title).toBe("Evening News");
    expect(res.page[0]?.channelName).toBe("News 1");
  });

  it("hides programs that have already ended", async () => {
    const { admin, channelId } = await setup();
    await admin.mutation(api.programAdmin.create, { channelId, ...base });
    const res = await admin.query(api.programAdmin.list, {
      paginationOpts: { numItems: 10, cursor: null },
      now: "2026-11-24T20:00:00.000Z",
    });
    expect(res.page).toHaveLength(0);
  });

  it("rejects unauthenticated callers", async () => {
    const { t, channelId } = await setup();
    await expect(t.mutation(api.programAdmin.create, { channelId, ...base })).rejects.toThrow(
      /Administrator access is required/,
    );
  });

  it("rejects an end time before the start time", async () => {
    const { admin, channelId } = await setup();
    await expect(
      admin.mutation(api.programAdmin.create, {
        channelId,
        ...base,
        endTime: "2026-11-24T17:00:00.000Z",
      }),
    ).rejects.toThrow(/after start/);
  });

  it("rejects blank titles and invalid dates", async () => {
    const { admin, channelId } = await setup();
    await expect(
      admin.mutation(api.programAdmin.create, { channelId, ...base, title: "   " }),
    ).rejects.toThrow(/Title is required/);
    await expect(
      admin.mutation(api.programAdmin.create, { channelId, ...base, startTime: "nope" }),
    ).rejects.toThrow(/valid date/);
  });

  it("rejects overlapping programs on the same channel", async () => {
    const { admin, channelId } = await setup();
    await admin.mutation(api.programAdmin.create, { channelId, ...base });
    await expect(
      admin.mutation(api.programAdmin.create, {
        channelId,
        ...base,
        title: "Clash",
        startTime: "2026-11-24T18:30:00.000Z",
        endTime: "2026-11-24T19:30:00.000Z",
      }),
    ).rejects.toThrow(/Overlaps/);
  });

  it("allows back-to-back programs", async () => {
    const { admin, channelId } = await setup();
    await admin.mutation(api.programAdmin.create, { channelId, ...base });
    await admin.mutation(api.programAdmin.create, {
      channelId,
      ...base,
      title: "Late News",
      startTime: "2026-11-24T19:00:00.000Z",
      endTime: "2026-11-24T20:00:00.000Z",
    });
  });

  it("lets a program be edited without clashing with itself, then deleted", async () => {
    const { admin, channelId } = await setup();
    const id = await admin.mutation(api.programAdmin.create, { channelId, ...base });
    await admin.mutation(api.programAdmin.update, {
      id,
      channelId,
      ...base,
      endTime: "2026-11-24T19:30:00.000Z",
    });
    await admin.mutation(api.programAdmin.remove, { id });
    const res = await admin.query(api.programAdmin.list, {
      paginationOpts: { numItems: 10, cursor: null },
      now: "2026-11-24T17:00:00.000Z",
    });
    expect(res.page).toHaveLength(0);
  });
});
