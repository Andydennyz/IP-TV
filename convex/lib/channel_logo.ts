import type { QueryCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel.d.ts";

/** Adds a servable `logoUrl` (or null) to a channel document. */
export async function withLogoUrl(ctx: QueryCtx, channel: Doc<"channels">) {
  const logoUrl = channel.logoImageId
    ? await ctx.storage.getUrl(channel.logoImageId)
    : (channel.sourceLogoUrl ?? null);
  return { ...channel, logoUrl };
}
