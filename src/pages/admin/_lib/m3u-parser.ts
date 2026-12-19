// Parses an M3U/M3U8 playlist string into a list of parsed entries.
// Supports both #EXTINF and extended attributes like tvg-name, tvg-logo, group-title.

export type M3UEntry = {
  name: string;
  url: string;
  group: string;
  tvgId: string;
  tvgLogo: string;
  duration: number;
};

function extractAttr(line: string, attr: string): string {
  const re = new RegExp(`${attr}="([^"]*)"`, "i");
  const m = re.exec(line);
  return m ? m[1].trim() : "";
}

export function parseM3U(text: string): M3UEntry[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const entries: M3UEntry[] = [];
  let pendingInfo: string | null = null;

  for (const line of lines) {
    if (line.startsWith("#EXTM3U")) {
      continue;
    }
    if (line.startsWith("#EXTINF:")) {
      pendingInfo = line;
      continue;
    }
    if (line.startsWith("#")) {
      // Other directives — ignore
      continue;
    }
    // URL line
    if (pendingInfo) {
      // Duration is the number right after #EXTINF:
      const durationMatch = /^#EXTINF:([\d.-]+)/i.exec(pendingInfo);
      const duration = durationMatch ? parseFloat(durationMatch[1]) : -1;

      // Channel name: last comma-separated segment on the #EXTINF line
      const commaIdx = pendingInfo.lastIndexOf(",");
      const rawName =
        commaIdx >= 0 ? pendingInfo.slice(commaIdx + 1).trim() : "";

      const tvgName = extractAttr(pendingInfo, "tvg-name");
      const group = extractAttr(pendingInfo, "group-title");
      const tvgId = extractAttr(pendingInfo, "tvg-id");
      const tvgLogo = extractAttr(pendingInfo, "tvg-logo");

      entries.push({
        name: tvgName || rawName || "Unknown Channel",
        url: line,
        group: group || "General",
        tvgId,
        tvgLogo,
        duration,
      });
      pendingInfo = null;
    }
  }

  return entries;
}
