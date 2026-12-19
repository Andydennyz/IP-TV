import { useState } from "react";
import { cn } from "@/lib/utils.ts";

type Props = {
  name: string;
  color: string;
  logoUrl?: string | null;
  className?: string; // size / radius / text size
};

function getInitials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();
}

// Shows the uploaded logo when available, otherwise the colored initials badge.
export default function ChannelLogo({ name, color, logoUrl, className }: Props) {
  // Remember which URL failed so a new upload gets a fresh attempt
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const isClass = color.startsWith("bg-");
  const showImage = !!logoUrl && failedUrl !== logoUrl;

  if (showImage) {
    return (
      <div
        className={cn(
          "w-9 h-9 rounded-md bg-white/95 flex items-center justify-center shrink-0 shadow-sm overflow-hidden",
          className
        )}
      >
        <img
          src={logoUrl}
          alt={`${name} logo`}
          loading="lazy"
          onError={() => setFailedUrl(logoUrl)}
          className="w-full h-full object-contain p-0.5"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "w-9 h-9 rounded-md flex items-center justify-center text-[11px] font-bold text-white shrink-0 shadow-sm",
        isClass && color,
        className
      )}
      style={isClass ? undefined : { backgroundColor: color }}
    >
      {getInitials(name)}
    </div>
  );
}
