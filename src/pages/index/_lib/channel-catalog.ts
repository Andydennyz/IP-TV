import type { ChannelWithLogo, D1CatalogChannel } from "./types.ts";

export function isD1CatalogChannel(value: unknown): value is D1CatalogChannel {
  if (!value || typeof value !== "object") return false;
  const channel = value as Record<string, unknown>;

  return (
    typeof channel.id === "string" &&
    typeof channel.categoryId === "string" &&
    typeof channel.name === "string" &&
    typeof channel.streamUrl === "string" &&
    typeof channel.logoColor === "string" &&
    typeof channel.description === "string" &&
    (channel.isLive === 0 || channel.isLive === 1) &&
    typeof channel.number === "number" &&
    (typeof channel.sourceId === "string" || channel.sourceId === null) &&
    (typeof channel.logoUrl === "string" || channel.logoUrl === null)
  );
}

export function parseD1CatalogResponse(value: unknown): D1CatalogChannel[] {
  if (
    !value ||
    typeof value !== "object" ||
    !("channels" in value) ||
    !Array.isArray(value.channels) ||
    value.channels.length === 0 ||
    !value.channels.every(isD1CatalogChannel)
  ) {
    throw new Error("The channel catalog response is invalid or empty.");
  }
  return value.channels;
}

export function mapD1CatalogChannels(
  channels: D1CatalogChannel[],
): ChannelWithLogo[] {
  return channels.map((channel) => ({
    _id: channel.id as ChannelWithLogo["_id"],
    categoryId: channel.categoryId as ChannelWithLogo["categoryId"],
    name: channel.name,
    streamUrl: channel.streamUrl,
    logoColor: channel.logoColor,
    description: channel.description,
    isLive: channel.isLive === 1,
    number: channel.number,
    sourceId: channel.sourceId ?? undefined,
    sourceLogoUrl: channel.logoUrl ?? undefined,
    logoUrl: channel.logoUrl,
  }));
}
