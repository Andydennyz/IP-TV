import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ChannelWithLogo } from "../_lib/types.ts";
import ChannelList from "./ChannelList.tsx";

describe("ChannelList", () => {
  it("renders only a small visible window for a large catalog", () => {
    const channels: ChannelWithLogo[] = Array.from(
      { length: 12_000 },
      (_, index) => ({
        _id: `channel-${index}` as ChannelWithLogo["_id"],
        categoryId: "category-1" as ChannelWithLogo["categoryId"],
        name: `Channel ${index + 1}`,
        streamUrl: `https://example.com/${index}.m3u8`,
        logoColor: "bg-blue-500",
        description: "Test channel",
        isLive: true,
        number: index + 1,
        logoUrl: null,
      }),
    );

    const onSelectChannel = vi.fn();
    const { container, queryByText } = render(
      <ChannelList
        channels={channels}
        currentChannel={channels[0]}
        onSelectChannel={onSelectChannel}
        favorites={[]}
        onToggleFavorite={vi.fn()}
        isLoading={false}
        view="all"
      />,
    );

    expect(container.querySelectorAll("[data-active]")).toHaveLength(12);
    expect(queryByText("Channel 12000")).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(onSelectChannel).toHaveBeenCalledWith(channels[1]);
  });
});
