"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { IMAGE_GROUPS, SITE_IMAGES, type SiteImageDef } from "@/lib/siteImages";
import { ImageField, inputCls, labelCls } from "@/components/admin/shared";

const card = "rounded-2xl border border-border-soft bg-white p-4 sm:p-5";

/** Every fixed picture on the site, grouped by where it shows up. Empty = the picture the site shipped with. */
export function SiteImagesPanel({
  images,
  onChange,
}: {
  images: Record<string, string>;
  /** An empty url puts the original picture back. */
  onChange: (key: string, url: string) => void;
}) {
  const [group, setGroup] = useState<string>(IMAGE_GROUPS[0]);
  const defs = SITE_IMAGES.filter((d) => d.group === group);

  return (
    <div className="space-y-4">
      <p className="text-xs text-ink-muted">
        Replace the logos, vehicle cutouts and page pictures that are not part of any list. Pick a tab, change a picture, then
        Save draft → Preview → Publish. “Use original” puts back the picture the site came with.
      </p>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {IMAGE_GROUPS.map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => setGroup(g)}
            className={cn("shrink-0 rounded-full px-3.5 py-1.5 text-[11px] font-bold", group === g ? "bg-accent-dark text-white" : "border border-border-soft bg-white text-ink-muted")}
          >{g}</button>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {defs.map((d) => (
          <Slot key={d.key} def={d} value={images[d.key] ?? ""} onChange={(url) => onChange(d.key, url)} />
        ))}
      </div>
    </div>
  );
}

function Slot({ def, value, onChange }: { def: SiteImageDef; value: string; onChange: (url: string) => void }) {
  const current = value || def.fallback;
  return (
    <section className={cn(card, "space-y-2")}>
      {def.kind === "image" ? (
        <ImageField label={def.label} aspect={def.aspect} contain value={current} onChange={onChange} />
      ) : (
        <VideoField label={def.label} value={current} onChange={onChange} />
      )}
      {def.hint && <p className="text-[11px] text-ink-muted">{def.hint}</p>}
      {value && (
        <button type="button" onClick={() => onChange("")} className="inline-flex items-center gap-1 text-[11px] font-bold text-accent-dark">
          <RotateCcw className="h-3 w-3" /> Use original
        </button>
      )}
    </section>
  );
}

/** Videos are too big to upload through the admin, so paste a link (https://…) or a path to a file in /videos. */
function VideoField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value);
  return (
    <div className="space-y-2">
      <label className={labelCls}>{label}</label>
      <video key={value} src={value} muted playsInline controls preload="metadata" className="aspect-video w-full max-w-xs rounded-xl bg-surface-alt object-cover" />
      <input
        className={inputCls}
        value={text}
        placeholder="https://… .mp4"
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          const v = text.trim();
          if (v === value) return;
          if ((v.startsWith("/") && !v.startsWith("//")) || v.startsWith("https://")) onChange(v);
          else setText(value);
        }}
      />
      <p className="text-[11px] text-ink-muted">Paste a link to an MP4 file (starts with https://). Keep it under about 20 MB.</p>
    </div>
  );
}
