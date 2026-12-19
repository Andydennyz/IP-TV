import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";
import { Keyboard } from "lucide-react";

type Props = {
  open: boolean;
  onClose: () => void;
};

type ShortcutGroup = {
  group: string;
  shortcuts: { keys: string[]; description: string }[];
};

const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    group: "Navigation",
    shortcuts: [
      { keys: ["↑", "↓"], description: "Switch channel up / down" },
      { keys: ["/"], description: "Search channels & programs" },
      { keys: ["Esc"], description: "Clear filter / close panel" },
    ],
  },
  {
    group: "Playback",
    shortcuts: [
      { keys: ["M"], description: "Mute / unmute" },
      { keys: ["F"], description: "Toggle fullscreen" },
    ],
  },
  {
    group: "Channel",
    shortcuts: [
      { keys: ["H"], description: "Toggle favorite on current channel" },
      { keys: ["I"], description: "Toggle channel info panel" },
    ],
  },
  {
    group: "App",
    shortcuts: [
      { keys: ["?"], description: "Show this help screen" },
    ],
  },
];

function Key({ label }: { label: string }) {
  return (
    <kbd className="inline-flex items-center justify-center min-w-[26px] h-6 px-1.5 rounded bg-muted border border-border text-[11px] font-mono font-semibold text-muted-foreground shadow-sm">
      {label}
    </kbd>
  );
}

export default function KeyboardShortcutsModal({ open, onClose }: Props) {
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Keyboard className="w-4 h-4 text-primary" />
            Keyboard Shortcuts
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5 pt-1">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.group}>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest mb-2">
                {group.group}
              </p>
              <div className="space-y-2">
                {group.shortcuts.map((s) => (
                  <div key={s.description} className="flex items-center justify-between gap-4">
                    <span className="text-sm text-foreground/80">{s.description}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      {s.keys.map((k, i) => (
                        <span key={k} className="flex items-center gap-1">
                          {i > 0 && (
                            <span className="text-muted-foreground/40 text-[10px]">/</span>
                          )}
                          <Key label={k} />
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <p className="text-[10px] text-muted-foreground/40 text-center pt-1">
          Shortcuts are disabled while the search box is focused
        </p>
      </DialogContent>
    </Dialog>
  );
}
