import { useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils.ts";

const MAX_BYTES = 2 * 1024 * 1024;

type Props = {
  /** Existing logo URL (when editing) or a local preview of a picked file */
  previewUrl: string | null;
  disabled?: boolean;
  onPick: (file: File) => void;
  onClear: () => void;
};

// Click-or-drop image picker. The upload itself happens when the form is saved.
export default function LogoUploader({ previewUrl, disabled, onPick, onClear }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function handleFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file (PNG, JPG, SVG or WebP).");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("Logo must be smaller than 2 MB.");
      return;
    }
    onPick(file);
  }

  return (
    <div className="flex items-center gap-3">
      <div
        role="button"
        tabIndex={0}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!disabled) handleFile(e.dataTransfer.files[0]);
        }}
        className={cn(
          "relative w-20 h-20 rounded-lg border-2 border-dashed flex items-center justify-center shrink-0 overflow-hidden transition-colors",
          disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:border-primary/60",
          dragging ? "border-primary bg-primary/10" : "border-border bg-muted/30"
        )}
      >
        {previewUrl ? (
          <img src={previewUrl} alt="Channel logo preview" className="w-full h-full object-contain bg-white/95 p-1" />
        ) : (
          <ImagePlus className="w-6 h-6 text-muted-foreground" />
        )}
      </div>

      <div className="min-w-0 space-y-1">
        <p className="text-xs text-muted-foreground">
          Drop an image or click to upload. PNG, JPG, SVG or WebP, up to 2 MB.
          Without a logo, the color badge is used.
        </p>
        {previewUrl && (
          <button
            type="button"
            onClick={onClear}
            disabled={disabled}
            className="flex items-center gap-1 text-xs text-destructive hover:underline cursor-pointer"
          >
            <X className="w-3 h-3" />
            Remove logo
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}
