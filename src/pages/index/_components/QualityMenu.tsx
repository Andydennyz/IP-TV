import { Settings2, Check } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import { cn } from "@/lib/utils.ts";
import {
  pickQualityOption,
  type QualityOption,
  type QualityPref,
} from "../_lib/quality.ts";

type Props = {
  options: QualityOption[];
  quality: QualityPref;
  activeHeight: number | null;
  onSelect: (pref: QualityPref) => void;
};

export default function QualityMenu({ options, quality, activeHeight, onSelect }: Props) {
  const selected = pickQualityOption(options, quality);
  const triggerLabel =
    quality === "auto"
      ? activeHeight
        ? `Auto · ${activeHeight}p`
        : "Auto"
      : (selected?.label ?? `${quality}p`);

  const rowClass = "flex items-center justify-between gap-6 cursor-pointer";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          title="Video quality"
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-lg cursor-pointer",
            "text-[11px] font-semibold border transition-all duration-150",
            "bg-black/50 border-white/10 text-white/60 hover:text-white hover:bg-black/70"
          )}
        >
          <Settings2 className="w-3.5 h-3.5" />
          {triggerLabel}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-40">
        <DropdownMenuLabel>Quality</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem className={rowClass} onSelect={() => onSelect("auto")}>
          <span>
            Auto
            {quality === "auto" && activeHeight ? (
              <span className="text-muted-foreground"> ({activeHeight}p)</span>
            ) : null}
          </span>
          {quality === "auto" && <Check className="w-3.5 h-3.5 text-primary" />}
        </DropdownMenuItem>
        {options.map((option) => (
          <DropdownMenuItem
            key={option.height}
            className={rowClass}
            onSelect={() => onSelect(option.height)}
          >
            <span>{option.label}</span>
            {quality !== "auto" && selected?.height === option.height && (
              <Check className="w-3.5 h-3.5 text-primary" />
            )}
          </DropdownMenuItem>
        ))}
        {options.length === 0 && (
          <p className="px-2 py-1.5 text-xs text-muted-foreground">
            This channel has a single quality
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
