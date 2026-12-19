import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "../_generated/server";

type AuthContext = Pick<QueryCtx | MutationCtx, "auth">;

export async function isAdmin(ctx: AuthContext): Promise<boolean> {
  const identity = await ctx.auth.getUserIdentity();
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();

  return Boolean(
    adminEmail &&
    identity?.emailVerified === true &&
    identity.email?.trim().toLowerCase() === adminEmail,
  );
}

export async function requireAdmin(ctx: AuthContext): Promise<void> {
  if (!(await isAdmin(ctx))) {
    throw new ConvexError({
      message: "Administrator access is required",
      code: "FORBIDDEN",
    });
  }
}
