"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Eye, ImagePlus, Plus, Rocket, Trash2, Undo2 } from "lucide-react";
import type {
  DestinationEntry,
  GalleryCategory,
  HomeHeroContent,
  MomentCollection,
  NavContent,
  SiteContent,
  SiteContentState,
} from "@/types/cms";
import { cn } from "@/lib/utils";
import { useAdminUi } from "@/components/admin/AdminUi";
import {
  Collapse,
  ImageField,
  LinesField,
  PAGE_HEAD,
  TextField,
  inputCls,
  labelCls,
  uploadImages,
} from "@/components/admin/shared";
import { SiteImagesPanel } from "@/components/admin/SiteImagesPanel";

type Section = "images" | "home" | "hero" | "nav" | "highlights" | "story" | "services" | "destinations" | "moments" | "about";
const SECTIONS: { id: Section; label: string }[] = [
  { id: "home", label: "Home page" },
  { id: "hero", label: "Hero" },
  { id: "nav", label: "Navigation" },
  { id: "story", label: "Scroll story" },
  { id: "highlights", label: "Strip & Why us" },
  { id: "services", label: "Services" },
  { id: "destinations", label: "Destinations" },
  { id: "moments", label: "Moments" },
  { id: "about", label: "About page" },
  { id: "images", label: "Site images" },
];
const CATEGORIES: GalleryCategory[] = ["Vehicles", "Tourism", "Weddings", "Events", "Company"];
const PLACEHOLDER = "/images/hero-sri-lanka.jpg";

const card = "rounded-2xl border border-border-soft bg-white p-4 sm:p-5";
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50);
function uniqueSlug(base: string, taken: string[]) {
  const b = slugify(base) || "item";
  let slug = b;
  for (let n = 2; taken.includes(slug); n++) slug = `${b}-${n}`;
  return slug;
}
function move<T>(arr: T[], i: number, dir: -1 | 1) {
  const j = i + dir;
  if (j < 0 || j >= arr.length) return;
  [arr[i], arr[j]] = [arr[j], arr[i]];
}

export function ContentEditor() {
  const { notify, confirmDelete } = useAdminUi();
  const [state, setState] = useState<SiteContentState | null>(null);
  const [form, setForm] = useState<SiteContent | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [section, setSection] = useState<Section>("home");
  const [open, setOpen] = useState<string | null>(null);
  const [newService, setNewService] = useState("");

  async function call(init?: RequestInit) {
    const res = await fetch("/api/admin/site-content", { ...init, headers: { "Content-Type": "application/json" } });
    const json = (await res.json()) as { siteContent?: SiteContentState; error?: string };
    if (!res.ok || !json.siteContent) {
      notify("error", json.error || "Request failed.");
      return null;
    }
    setState(json.siteContent);
    return json.siteContent;
  }

  useEffect(() => {
    call().then((s) => s && setForm(structuredClone(s.draft ?? s.published)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!form || !state) return <p className="text-sm text-ink-muted">Loading…</p>;

  const update = (fn: (d: SiteContent) => void) => {
    const next = structuredClone(form);
    fn(next);
    setForm(next);
    setDirty(true);
  };

  async function run(msg: string, fn: () => Promise<unknown>) {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
    if (msg) notify("success", msg);
  }
  const saveDraft = () =>
    run("Draft saved (not live yet).", async () => {
      const s = await call({ method: "PUT", body: JSON.stringify(form) });
      if (s) setDirty(false);
    });
  const action = (a: string, msg: string, reload = true) =>
    run(msg, async () => {
      const s = await call({ method: "POST", body: JSON.stringify({ action: a }) });
      if (s && reload) {
        setForm(structuredClone(s.draft ?? s.published));
        setDirty(false);
      }
    });
  const hasDraft = Boolean(state.draft);
  const toggle = (id: string) => setOpen(open === id ? null : id);

  return (
    <div className="space-y-5">
      <div className={cn("flex items-center justify-between gap-3 lg:flex-wrap lg:gap-4", PAGE_HEAD)}>
        <div className="min-w-0">
          <h1 className="font-serif text-base font-semibold leading-tight text-ink sm:text-xl lg:text-3xl">Pages &amp; Sections</h1>
          <p className="truncate text-[11px] text-ink-muted sm:mt-1 sm:whitespace-normal sm:text-xs lg:text-sm">
            Edit text and photos for the home page, services, destinations, Moments and About, plus logos, vehicle cutouts and page pictures under Site images. Changes stay in a draft until you publish.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className={cn("whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold sm:px-3 sm:text-xs", dirty ? "bg-amber-200" : hasDraft ? "bg-sky-200" : "bg-emerald-200")}>
            {dirty ? "Unsaved" : hasDraft ? "Draft saved" : "Live"}
          </span>
          {dirty && (
            <button type="button" disabled={busy} onClick={saveDraft} className="rounded-full bg-accent-dark px-3.5 py-1.5 text-xs font-bold text-white lg:hidden">Save</button>
          )}
        </div>
      </div>

      <div className={cn(card, "flex flex-wrap gap-2")}>
        <button disabled={busy || !dirty} onClick={saveDraft} className="rounded-lg bg-ink px-4 py-2 text-xs font-bold text-white disabled:opacity-40">Save draft</button>
        <button
          disabled={busy || !hasDraft || dirty}
          onClick={async () => { await action("preview-on", "", false); window.open("/", "_blank"); }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border-soft px-4 py-2 text-xs font-bold disabled:opacity-40"
        ><Eye className="h-3.5 w-3.5" /> Preview draft</button>
        <button disabled={busy} onClick={() => action("preview-off", "Preview turned off.", false)} className="rounded-lg border border-border-soft px-4 py-2 text-xs font-bold">Stop previewing</button>
        <button disabled={busy || !hasDraft || dirty} onClick={() => action("publish", "Changes published to the live site.")} className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white disabled:opacity-40"><Rocket className="h-3.5 w-3.5" /> Publish</button>
        <button
          disabled={busy || !hasDraft}
          onClick={async () => { if (await confirmDelete({ title: "Discard this draft?", message: "Your unpublished page changes will be lost.", confirmLabel: "Discard" })) action("discard", "Draft discarded."); }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border-soft px-4 py-2 text-xs font-bold disabled:opacity-40"
        ><Trash2 className="h-3.5 w-3.5" /> Discard draft</button>
        <button disabled={busy || !state.previous} onClick={() => action("rollback", "Live site rolled back to the previous version.")} className="inline-flex items-center gap-1.5 rounded-lg border border-border-soft px-4 py-2 text-xs font-bold disabled:opacity-40"><Undo2 className="h-3.5 w-3.5" /> Roll back live</button>
        <p className="w-full text-[11px] text-ink-muted">Save the draft, preview it on the site, then publish. Last published {new Date(state.publishedAt).toLocaleString()}.</p>
      </div>

      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => { setSection(s.id); setOpen(null); }}
            className={cn("shrink-0 rounded-full px-4 py-2 text-xs font-bold", section === s.id ? "bg-ink text-white" : "border border-border-soft bg-white text-ink-muted")}
          >{s.label}</button>
        ))}
      </div>

      {section === "images" && (
        <SiteImagesPanel
          images={form.images ?? {}}
          onChange={(key, url) => update((d) => { d.images = { ...(d.images ?? {}) }; if (url) d.images[key] = url; else delete d.images[key]; })}
        />
      )}

      {section === "home" && (
        <div className="space-y-4">
          <section className={cn(card, "space-y-3")}>
            <h2 className="font-semibold">“Explore Sri Lanka” section</h2>
            <TextField label="Heading" value={form.home.exploreHeading} onChange={(v) => update((d) => { d.home.exploreHeading = v; })} />
            <TextField label="“View all” button" value={form.home.exploreViewAllLabel} onChange={(v) => update((d) => { d.home.exploreViewAllLabel = v; })} />
            <p className="text-[11px] text-ink-muted">The destination cards themselves are edited in the Destinations tab.</p>
          </section>
          <section className={cn(card, "space-y-3")}>
            <h2 className="font-semibold">“Moments in Motion” section</h2>
            <TextField label="Heading" value={form.home.momentsHeading} onChange={(v) => update((d) => { d.home.momentsHeading = v; })} />
            <TextField label="Sub-heading" value={form.home.momentsSubheading} onChange={(v) => update((d) => { d.home.momentsSubheading = v; })} />
            <p className="text-[11px] text-ink-muted">The photo collections are edited in the Moments tab.</p>
          </section>
          <section className={cn(card, "space-y-3")}>
            <h2 className="font-semibold">About section (home page)</h2>
            <ImageField label="Background photo" value={form.home.aboutImage} onChange={(v) => update((d) => { d.home.aboutImage = v; })} />
            <TextField label="Photo description (for screen readers)" value={form.home.aboutImageAlt} onChange={(v) => update((d) => { d.home.aboutImageAlt = v; })} />
            <TextField label="Small top label" value={form.home.aboutEyebrow} onChange={(v) => update((d) => { d.home.aboutEyebrow = v; })} />
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="Big text, line 1" value={form.home.aboutLine1} onChange={(v) => update((d) => { d.home.aboutLine1 = v; })} />
              <TextField label="Big text, line 2" value={form.home.aboutLine2} onChange={(v) => update((d) => { d.home.aboutLine2 = v; })} />
            </div>
            <TextField label="Statement" value={form.home.aboutStatement} onChange={(v) => update((d) => { d.home.aboutStatement = v; })} />
            <TextField label="Supporting text" multiline value={form.home.aboutSupporting} onChange={(v) => update((d) => { d.home.aboutSupporting = v; })} />
            <TextField label="Link label" value={form.home.aboutLinkLabel} onChange={(v) => update((d) => { d.home.aboutLinkLabel = v; })} />
          </section>
        </div>
      )}

      {section === "highlights" && (
        <div className="space-y-4">
          <section className={cn(card, "space-y-3")}>
            <h2 className="font-semibold">Moving strip (black bar)</h2>
            <LinesField label="Items" rows={10} value={form.marquee} onChange={(v) => update((d) => { d.marquee = v; })} />
            <p className="text-[11px] text-ink-muted">Between 3 and 20 items. They scroll across the black bar under the train section.</p>
          </section>
          <section className={cn(card, "space-y-3")}>
            <h2 className="font-semibold">“Why GA Tours?” heading</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="Red word" value={form.why.headingAccent} onChange={(v) => update((d) => { d.why.headingAccent = v; })} />
              <TextField label="Rest of heading" value={form.why.heading} onChange={(v) => update((d) => { d.why.heading = v; })} />
            </div>
          </section>
          {form.why.items.map((it, i) => (
            <Collapse key={i} title={it.title} subtitle={`Point ${String(i + 1).padStart(2, "0")}`} open={open === `w${i}`} onToggle={() => toggle(`w${i}`)}>
              <TextField label="Title" value={it.title} onChange={(v) => update((d) => { d.why.items[i].title = v; })} />
              <TextField label="Description" multiline rows={2} value={it.description} onChange={(v) => update((d) => { d.why.items[i].description = v; })} />
            </Collapse>
          ))}
          <p className="text-[11px] text-ink-muted">There are always 6 points, shown in two rows of three.</p>
        </div>
      )}

      {section === "story" && (
        <div className="space-y-4">
          <p className="rounded-xl bg-white p-3 text-[11px] text-ink-muted">
            The text that appears over the moving train on the home page, followed by the “Your plans. Our services.” list. Each line you type shows as its own line on the page.
          </p>
          <section className={cn(card, "space-y-3")}>
            <h2 className="font-semibold">Opening</h2>
            <TextField label="Small label" value={form.freight.eyebrow} onChange={(v) => update((d) => { d.freight.eyebrow = v; })} />
            <LinesField label="Big headline" rows={4} value={form.freight.headlineLines} onChange={(v) => update((d) => { d.freight.headlineLines = v; })} />
          </section>
          {form.freight.features.map((f, i) => (
            <Collapse
              key={i}
              title={f.titleLines.join(" ") || `Block ${i + 1}`}
              subtitle={`Block ${i + 1} of 5`}
              open={open === `f${i}`}
              onToggle={() => toggle(`f${i}`)}
            >
              <LinesField label="Title" rows={2} value={f.titleLines} onChange={(v) => update((d) => { d.freight.features[i].titleLines = v; })} />
              <LinesField label="Description" rows={4} value={f.descLines} onChange={(v) => update((d) => { d.freight.features[i].descLines = v; })} />
            </Collapse>
          ))}
          <section className={cn(card, "space-y-3")}>
            <h2 className="font-semibold">“Your plans. Our services.”</h2>
            <TextField label="Heading, first line" value={form.freight.servicesHeading} onChange={(v) => update((d) => { d.freight.servicesHeading = v; })} />
            <TextField label="Heading, second line (faded)" value={form.freight.servicesHeadingDim} onChange={(v) => update((d) => { d.freight.servicesHeadingDim = v; })} />
            <TextField label="Paragraph" multiline rows={3} value={form.freight.servicesParagraph} onChange={(v) => update((d) => { d.freight.servicesParagraph = v; })} />
          </section>
          {form.freight.serviceRows.map((r, i) => (
            <Collapse
              key={i}
              title={r.title}
              subtitle={r.subtitle}
              open={open === `r${i}`}
              onToggle={() => toggle(`r${i}`)}
            >
              <TextField label="Title" value={r.title} onChange={(v) => update((d) => { d.freight.serviceRows[i].title = v; })} />
              <TextField label="Sub-title" value={r.subtitle} onChange={(v) => update((d) => { d.freight.serviceRows[i].subtitle = v; })} />
              <TextField label="Description" multiline rows={4} value={r.description} onChange={(v) => update((d) => { d.freight.serviceRows[i].description = v; })} />
              <TextField label="Button label" value={r.cta} onChange={(v) => update((d) => { d.freight.serviceRows[i].cta = v; })} />
              <TextField label="Link to" value={r.href} onChange={(v) => update((d) => { d.freight.serviceRows[i].href = v; })} hint="A page on this site, starting with /, e.g. /tourism" />
            </Collapse>
          ))}
        </div>
      )}

      {section === "nav" && (
        <NavEditor
          nav={form.nav}
          pages={[
            ["/", "Home"], ["/our-fleet", "Our Fleet"], ["/destinations", "Destinations"], ["/gallery", "Gallery"],
            ["/about", "About"], ["/contact", "Contact"], ["/feedback", "Feedback"],
            ...form.services.map((s): [string, string] => [s.href, s.title]),
            ...form.destinations.map((d): [string, string] => [`/destinations/${d.slug}`, d.name]),
          ]}
          update={(fn) => update((d) => fn(d.nav))}
          confirmDelete={confirmDelete}
        />
      )}

      {section === "hero" && (
        <HeroEditor
          hero={form.hero}
          open={open}
          toggle={toggle}
          update={(fn) => update((d) => fn(d.hero))}
          confirmDelete={confirmDelete}
        />
      )}

      {section === "services" && (
        <div className="space-y-3">
          <div className={cn(card, "flex gap-2 !p-3")}>
            <input className={inputCls} placeholder="New service name" value={newService} onChange={(e) => setNewService(e.target.value)} />
            <button
              type="button"
              disabled={form.services.length >= 12}
              onClick={() => {
                if (!newService.trim()) return notify("error", "Enter a service name first.");
                const slug = uniqueSlug(newService, form.services.map((x) => x.slug));
                update((d) => {
                  d.services.push({
                    slug, title: newService.trim(), shortTitle: newService.trim(), badge: "", summary: "", description: "",
                    image: PLACEHOLDER, highlights: [], useCases: [], requirements: [], whatsappNumber: "", ctaLabel: "Enquire on WhatsApp",
                    href: `/services/${slug}`,
                  });
                });
                setNewService("");
                setOpen(slug);
                notify("info", "Service added. Add its photo and text, then save the draft.");
              }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-sm font-bold text-white disabled:opacity-40 lg:text-xs"
            ><Plus className="h-3.5 w-3.5" /> Add</button>
          </div>
          {form.services.map((sv, i) => (
            <Collapse
              key={sv.slug}
              title={sv.title}
              subtitle={sv.badge}
              thumb={sv.image}
              open={open === sv.slug}
              onToggle={() => toggle(sv.slug)}
              actions={
                <div className="flex shrink-0 items-center">
                  <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => update((d) => move(d.services, i, -1))} className="p-1.5 text-ink-muted disabled:opacity-25"><ArrowUp className="h-4 w-4" /></button>
                  <button type="button" aria-label="Move down" disabled={i === form.services.length - 1} onClick={() => update((d) => move(d.services, i, 1))} className="p-1.5 text-ink-muted disabled:opacity-25"><ArrowDown className="h-4 w-4" /></button>
                </div>
              }
            >
              <ImageField label="Photo" value={sv.image} onChange={(v) => update((d) => { d.services[i].image = v; })} />
              <TextField label="Title" value={sv.title} onChange={(v) => update((d) => { d.services[i].title = v; })} />
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField label="Short title" value={sv.shortTitle} onChange={(v) => update((d) => { d.services[i].shortTitle = v; })} />
                <TextField label="Badge" value={sv.badge} onChange={(v) => update((d) => { d.services[i].badge = v; })} />
              </div>
              <TextField label="Summary" multiline rows={2} value={sv.summary} onChange={(v) => update((d) => { d.services[i].summary = v; })} />
              <TextField label="Description" multiline rows={5} value={sv.description} onChange={(v) => update((d) => { d.services[i].description = v; })} />
              <LinesField label="Highlights" value={sv.highlights} onChange={(v) => update((d) => { d.services[i].highlights = v; })} />
              <LinesField label="Typical uses" value={sv.useCases} onChange={(v) => update((d) => { d.services[i].useCases = v; })} />
              <LinesField label="Requirements" value={sv.requirements ?? []} onChange={(v) => update((d) => { d.services[i].requirements = v; })} />
              <TextField label="Button label" value={sv.ctaLabel} onChange={(v) => update((d) => { d.services[i].ctaLabel = v; })} />
              <p className="text-[11px] text-ink-muted">Page address: {sv.href}</p>
              <button
                type="button"
                onClick={async () => { if (await confirmDelete({ title: `Delete "${sv.title}"?`, message: sv.href.startsWith("/services/") ? "Its page disappears from the site once you publish." : "Its page and menu link disappear once you publish." })) update((d) => { d.services.splice(i, 1); }); }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-red-600"
              ><Trash2 className="h-3.5 w-3.5" /> Delete service</button>
            </Collapse>
          ))}
        </div>
      )}

      {section === "destinations" && (
        <DestinationsEditor
          items={form.destinations}
          open={open}
          toggle={toggle}
          update={(fn) => update((d) => fn(d.destinations))}
          confirmDelete={confirmDelete}
          notify={notify}
        />
      )}

      {section === "moments" && (
        <MomentsEditor
          items={form.moments}
          open={open}
          toggle={toggle}
          update={(fn) => update((d) => fn(d.moments))}
          confirmDelete={confirmDelete}
          notify={notify}
        />
      )}

      {section === "about" && (
        <section className={cn(card, "space-y-4")}>
          <TextField label="Small top label" value={form.aboutPage.eyebrow} onChange={(v) => update((d) => { d.aboutPage.eyebrow = v; })} />
          <TextField label="Headline" multiline rows={2} value={form.aboutPage.headline} onChange={(v) => update((d) => { d.aboutPage.headline = v; })} />
          <TextField label="Our story" multiline rows={9} value={form.aboutPage.story} onChange={(v) => update((d) => { d.aboutPage.story = v; })} hint="Leave a blank line between paragraphs." />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <ImageField label="Back photo" value={form.aboutPage.photoBack} onChange={(v) => update((d) => { d.aboutPage.photoBack = v; })} />
              <TextField label="Description" value={form.aboutPage.photoBackAlt} onChange={(v) => update((d) => { d.aboutPage.photoBackAlt = v; })} />
            </div>
            <div className="space-y-2">
              <ImageField label="Front photo" value={form.aboutPage.photoFront} onChange={(v) => update((d) => { d.aboutPage.photoFront = v; })} />
              <TextField label="Description" value={form.aboutPage.photoFrontAlt} onChange={(v) => update((d) => { d.aboutPage.photoFrontAlt = v; })} />
            </div>
          </div>
          <div>
            <span className={labelCls}>Numbers shown beside the photos ({form.aboutPage.stats.length}/6)</span>
            <div className="space-y-2">
              {form.aboutPage.stats.map((st, i) => (
                <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
                  <input className={inputCls} placeholder="Label" value={st.label} onChange={(e) => update((d) => { d.aboutPage.stats[i].label = e.target.value; })} />
                  <input className={inputCls} placeholder="Value" value={st.value} onChange={(e) => update((d) => { d.aboutPage.stats[i].value = e.target.value; })} />
                  <button type="button" aria-label="Delete" onClick={async () => { if (await confirmDelete({ title: "Delete this item?", message: `"${st.label || "Untitled"}" will be removed.` })) update((d) => { d.aboutPage.stats.splice(i, 1); }); }} className="p-2 text-red-600"><Trash2 className="h-4 w-4" /></button>
                </div>
              ))}
            </div>
            <button type="button" disabled={form.aboutPage.stats.length >= 6} onClick={() => update((d) => { d.aboutPage.stats.push({ label: "", value: "" }); })} className="mt-2 inline-flex items-center gap-1 text-xs font-bold disabled:opacity-40"><Plus className="h-3.5 w-3.5" /> Add number</button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="Coverage box title" value={form.aboutPage.coverageTitle} onChange={(v) => update((d) => { d.aboutPage.coverageTitle = v; })} hint="The coverage text itself comes from SEO & Settings." />
            <TextField label="Button label" value={form.aboutPage.ctaLabel} onChange={(v) => update((d) => { d.aboutPage.ctaLabel = v; })} />
          </div>
        </section>
      )}
    </div>
  );
}

type Ui = ReturnType<typeof useAdminUi>;

function NavEditor({
  nav, pages, update, confirmDelete,
}: {
  nav: NavContent;
  pages: [string, string][];
  update: (fn: (n: NavContent) => void) => void;
  confirmDelete: Ui["confirmDelete"];
}) {
  const btn = "p-1.5 text-ink-muted disabled:opacity-25";
  const row = (kind: "main" | "menu", i: number, count: number, label: string) => (
    <div className="flex shrink-0 items-center">
      <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => update((n) => move(n[kind], i, -1))} className={btn}><ArrowUp className="h-4 w-4" /></button>
      <button type="button" aria-label="Move down" disabled={i === count - 1} onClick={() => update((n) => move(n[kind], i, 1))} className={btn}><ArrowDown className="h-4 w-4" /></button>
      <button
        type="button"
        aria-label="Delete"
        disabled={kind === "main" && count <= 2}
        onClick={async () => { if (await confirmDelete({ title: "Delete this link?", message: `"${label || "Untitled"}" will be removed from the menu.` })) update((n) => { n[kind].splice(i, 1); }); }}
        className="p-1.5 text-red-600 disabled:opacity-30"
      ><Trash2 className="h-4 w-4" /></button>
    </div>
  );
  return (
    <div className="space-y-5">
      <datalist id="nav-pages">
        {pages.map(([href, name]) => <option key={href} value={href}>{name}</option>)}
      </datalist>

      <section className={cn(card, "space-y-3")}>
        <h2 className="font-semibold">Top bar links <span className="text-xs font-normal text-ink-muted">({nav.main.length}/8)</span></h2>
        <p className="text-[11px] text-ink-muted">The links across the top of every page. Tick “Opens the Services list” to turn a link into a drop-down of your services (only one allowed).</p>
        {nav.main.map((m, i) => (
          <div key={i} className="space-y-2 rounded-xl border border-border-soft p-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <input className={inputCls} placeholder="Name" maxLength={30} value={m.label} onChange={(e) => update((n) => { n.main[i].label = e.target.value; })} />
              <input className={cn(inputCls, m.dropdown && "opacity-40")} list="nav-pages" placeholder="/page or https://…" disabled={m.dropdown} value={m.dropdown ? "" : m.href} onChange={(e) => update((n) => { n.main[i].href = e.target.value; })} />
            </div>
            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={m.dropdown}
                  disabled={!m.dropdown && nav.main.some((x) => x.dropdown)}
                  onChange={(e) => update((n) => { n.main[i].dropdown = e.target.checked; if (e.target.checked) n.main[i].href = "/"; })}
                /> Opens the Services list
              </label>
              {row("main", i, nav.main.length, m.label)}
            </div>
          </div>
        ))}
        <button
          type="button"
          disabled={nav.main.length >= 8}
          onClick={() => update((n) => { n.main.push({ label: "New link", href: "/", dropdown: false }); })}
          className="inline-flex items-center gap-1 text-xs font-bold disabled:opacity-40"
        ><Plus className="h-3.5 w-3.5" /> Add link</button>
      </section>

      <section className={cn(card, "space-y-3")}>
        <h2 className="font-semibold">Menu button list <span className="text-xs font-normal text-ink-muted">({nav.menu.length}/14)</span></h2>
        <p className="text-[11px] text-ink-muted">The list that opens from the round menu button at the right of the top bar. It is the main menu on phones.</p>
        {nav.menu.map((m, i) => (
          <div key={i} className="space-y-2 rounded-xl border border-border-soft p-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <input className={inputCls} placeholder="Name" maxLength={30} value={m.label} onChange={(e) => update((n) => { n.menu[i].label = e.target.value; })} />
              <input className={inputCls} list="nav-pages" placeholder="/page or https://…" value={m.href} onChange={(e) => update((n) => { n.menu[i].href = e.target.value; })} />
            </div>
            <div className="flex justify-end">{row("menu", i, nav.menu.length, m.label)}</div>
          </div>
        ))}
        <button
          type="button"
          disabled={nav.menu.length >= 14}
          onClick={() => update((n) => { n.menu.push({ label: "New link", href: "/" }); })}
          className="inline-flex items-center gap-1 text-xs font-bold disabled:opacity-40"
        ><Plus className="h-3.5 w-3.5" /> Add link</button>
      </section>
      <p className="px-1 text-[11px] text-ink-muted">Links must start with “/” for pages on this site, or “https://” for other websites. The footer links are not part of this tab.</p>
    </div>
  );
}

function HeroEditor({
  hero, open, toggle, update, confirmDelete,
}: {
  hero: HomeHeroContent;
  open: string | null;
  toggle: (id: string) => void;
  update: (fn: (h: HomeHeroContent) => void) => void;
  confirmDelete: Ui["confirmDelete"];
}) {
  return (
    <div className="space-y-5">
      <section className="space-y-3">
        <h2 className="px-1 text-sm font-semibold">Slides <span className="font-normal text-ink-muted">({hero.slides.length}/8) · they change automatically</span></h2>
        {hero.slides.map((s, i) => (
          <Collapse
            key={i}
            title={s.lines.join(" ") || "Untitled slide"}
            subtitle={s.subtitle}
            thumb={s.image}
            open={open === "hs" + i}
            onToggle={() => toggle("hs" + i)}
            actions={
              <div className="flex shrink-0 items-center">
                <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => update((h) => move(h.slides, i, -1))} className="p-1.5 text-ink-muted disabled:opacity-25"><ArrowUp className="h-4 w-4" /></button>
                <button type="button" aria-label="Move down" disabled={i === hero.slides.length - 1} onClick={() => update((h) => move(h.slides, i, 1))} className="p-1.5 text-ink-muted disabled:opacity-25"><ArrowDown className="h-4 w-4" /></button>
              </div>
            }
          >
            <ImageField label="Background photo (computer)" value={s.image} onChange={(v) => update((h) => { h.slides[i].image = v; })} />
            <ImageField label="Portrait photo (phones)" aspect="aspect-[3/4]" value={s.mobileImage} onChange={(v) => update((h) => { h.slides[i].mobileImage = v; })} />
            <div>
              <label className={labelCls}>Photo focus (up/down): {s.position}</label>
              <input type="range" min={0} max={100} value={parseInt(s.position) || 0} onChange={(e) => update((h) => { h.slides[i].position = e.target.value + "%"; })} className="w-full accent-[var(--color-accent)]" />
              <p className="text-[11px] text-ink-muted">Slide this if the vehicles are cut off on the page.</p>
            </div>
            <LinesField label="Big title (one line per row, max 3)" rows={3} value={s.lines} onChange={(v) => update((h) => { h.slides[i].lines = v.slice(0, 3); })} />
            <TextField label="Title on phones" value={s.mobileTitle} onChange={(v) => update((h) => { h.slides[i].mobileTitle = v; })} />
            <TextField label="Right-hand heading" value={s.subtitle} onChange={(v) => update((h) => { h.slides[i].subtitle = v; })} />
            <TextField label="Right-hand paragraph" multiline rows={3} value={s.description} onChange={(v) => update((h) => { h.slides[i].description = v; })} />
            <button
              type="button"
              disabled={hero.slides.length <= 1}
              onClick={async () => { if (await confirmDelete({ title: "Delete this slide?", message: `"${s.lines.join(" ")}" disappears from the site once you publish.` })) update((h) => { h.slides.splice(i, 1); }); }}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-red-600 disabled:opacity-40"
            ><Trash2 className="h-3.5 w-3.5" /> {hero.slides.length <= 1 ? "Keep at least 1 slide" : "Delete slide"}</button>
          </Collapse>
        ))}
        <button
          type="button"
          disabled={hero.slides.length >= 8}
          onClick={() => {
            update((h) => { h.slides.push({ lines: ["NEW SLIDE"], mobileTitle: "New slide", subtitle: "", description: "", image: PLACEHOLDER, mobileImage: PLACEHOLDER, position: "60%" }); });
            toggle("hs" + hero.slides.length);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-sm font-bold text-white disabled:opacity-40 lg:text-xs"
        ><Plus className="h-3.5 w-3.5" /> Add slide</button>
      </section>

      <section className={cn(card, "space-y-3")}>
        <h2 className="font-semibold">Numbers bar <span className="text-xs font-normal text-ink-muted">({hero.stats.length}/6)</span></h2>
        <p className="text-[11px] text-ink-muted">The numbers count up when visitors scroll to them. Example: value 4.9, decimals 1, ending “/5”.</p>
        {hero.stats.map((st, i) => (
          <div key={i} className="space-y-2 rounded-xl border border-border-soft p-3">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className={labelCls}>Value</label>
                <input type="number" min={0} step="any" className={inputCls} value={st.target} onChange={(e) => update((h) => { h.stats[i].target = Number(e.target.value) || 0; })} />
              </div>
              <div>
                <label className={labelCls}>Decimals</label>
                <select className={inputCls} value={st.decimals} onChange={(e) => update((h) => { h.stats[i].decimals = Number(e.target.value); })}>
                  <option value={0}>0</option><option value={1}>1</option><option value={2}>2</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Ending</label>
                <input className={inputCls} maxLength={8} placeholder="+" value={st.suffix} onChange={(e) => update((h) => { h.stats[i].suffix = e.target.value; })} />
              </div>
            </div>
            <TextField label="Label" value={st.caption} onChange={(v) => update((h) => { h.stats[i].caption = v; })} />
            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-2 text-xs font-medium">
                <input type="checkbox" checked={st.useGrouping} onChange={(e) => update((h) => { h.stats[i].useGrouping = e.target.checked; })} /> Show thousands comma (1,000)
              </label>
              <div className="flex items-center">
                <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => update((h) => move(h.stats, i, -1))} className="p-1.5 text-ink-muted disabled:opacity-25"><ArrowUp className="h-4 w-4" /></button>
                <button type="button" aria-label="Move down" disabled={i === hero.stats.length - 1} onClick={() => update((h) => move(h.stats, i, 1))} className="p-1.5 text-ink-muted disabled:opacity-25"><ArrowDown className="h-4 w-4" /></button>
                <button
                  type="button"
                  aria-label="Delete"
                  disabled={hero.stats.length <= 2}
                  onClick={async () => { if (await confirmDelete({ title: "Delete this number?", message: `"${st.caption || "Untitled"}" will be removed.` })) update((h) => { h.stats.splice(i, 1); }); }}
                  className="p-1.5 text-red-600 disabled:opacity-30"
                ><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          </div>
        ))}
        <button
          type="button"
          disabled={hero.stats.length >= 6}
          onClick={() => update((h) => { h.stats.push({ target: 0, decimals: 0, useGrouping: false, suffix: "+", caption: "New number" }); })}
          className="inline-flex items-center gap-1 text-xs font-bold disabled:opacity-40"
        ><Plus className="h-3.5 w-3.5" /> Add number</button>
      </section>

      <section className={cn(card, "space-y-3")}>
        <h2 className="font-semibold">Top bar button</h2>
        <TextField label="Button text (“Inquire Now”)" value={hero.inquireLabel} onChange={(v) => update((h) => { h.inquireLabel = v; })} />
      </section>
    </div>
  );
}

function DestinationsEditor({
  items, open, toggle, update, confirmDelete, notify,
}: {
  items: DestinationEntry[];
  open: string | null;
  toggle: (id: string) => void;
  update: (fn: (list: DestinationEntry[]) => void) => void;
  confirmDelete: Ui["confirmDelete"];
  notify: Ui["notify"];
}) {
  const [name, setName] = useState("");
  const set = (i: number, patch: Partial<DestinationEntry>) => update((l) => { Object.assign(l[i], patch); });
  return (
    <div className="space-y-3">
      <div className={cn(card, "flex gap-2 !p-3")}>
        <input className={inputCls} placeholder="New destination name" value={name} onChange={(e) => setName(e.target.value)} />
        <button
          type="button"
          onClick={() => {
            if (!name.trim()) return notify("error", "Enter a destination name first.");
            const slug = uniqueSlug(name, items.map((x) => x.slug));
            update((l) => { l.push({ slug, name: name.trim(), area: "", description: "", highlights: [], nearby: [], image: PLACEHOLDER }); });
            setName("");
            toggle(slug);
            notify("info", "Destination added. Add its photo and text.");
          }}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-sm font-bold text-white lg:text-xs"
        ><Plus className="h-3.5 w-3.5" /> Add</button>
      </div>
      {items.map((d, i) => (
        <Collapse
          key={d.slug}
          title={d.name}
          subtitle={d.area}
          thumb={d.image}
          open={open === d.slug}
          onToggle={() => toggle(d.slug)}
          actions={
            <div className="flex shrink-0 items-center">
              <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => update((l) => move(l, i, -1))} className="p-1.5 text-ink-muted disabled:opacity-25"><ArrowUp className="h-4 w-4" /></button>
              <button type="button" aria-label="Move down" disabled={i === items.length - 1} onClick={() => update((l) => move(l, i, 1))} className="p-1.5 text-ink-muted disabled:opacity-25"><ArrowDown className="h-4 w-4" /></button>
            </div>
          }
        >
          <ImageField label="Photo" value={d.image} onChange={(v) => set(i, { image: v })} />
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="Name" value={d.name} onChange={(v) => set(i, { name: v })} />
            <TextField label="Area / region" value={d.area} onChange={(v) => set(i, { area: v })} />
          </div>
          <TextField label="Description" multiline rows={5} value={d.description} onChange={(v) => set(i, { description: v })} />
          <LinesField label="Highlights" rows={3} value={d.highlights} onChange={(v) => set(i, { highlights: v })} />
          <LinesField label="Nearby attractions" rows={3} value={d.nearby} onChange={(v) => set(i, { nearby: v })} />
          <p className="text-[11px] text-ink-muted">Page address: /destinations/{d.slug}</p>
          <button
            type="button"
            disabled={items.length <= 1}
            onClick={async () => { if (await confirmDelete({ title: `Delete "${d.name}"?`, message: "It disappears from the site once you publish." })) update((l) => { l.splice(i, 1); }); }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-red-600 disabled:opacity-40"
          ><Trash2 className="h-3.5 w-3.5" /> Delete destination</button>
        </Collapse>
      ))}
    </div>
  );
}

function MomentsEditor({
  items, open, toggle, update, confirmDelete, notify,
}: {
  items: MomentCollection[];
  open: string | null;
  toggle: (id: string) => void;
  update: (fn: (list: MomentCollection[]) => void) => void;
  confirmDelete: Ui["confirmDelete"];
  notify: Ui["notify"];
}) {
  const [title, setTitle] = useState("");
  const [upBusy, setUpBusy] = useState<string | null>(null);
  const [openPhoto, setOpenPhoto] = useState<string | null>(null);
  const set = (i: number, patch: Partial<MomentCollection>) => update((l) => { Object.assign(l[i], patch); });

  const titleFromFile = (name: string) =>
    name
      .replace(/\.[^.]+$/, "")
      .replace(/[-_]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/\b\w/g, (ch) => ch.toUpperCase())
      .slice(0, 80);

  async function addPhotos(i: number, files: FileList | null) {
    if (!files?.length) return;
    const slug = items[i].slug;
    const names = Array.from(files).map((f) => titleFromFile(f.name));
    setUpBusy(slug);
    try {
      const urls = await uploadImages(files);
      let firstPhotoKey: string | null = null;
      update((l) => {
        urls.forEach((u, idx) => {
          const id = `mom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
          if (idx === 0) firstPhotoKey = slug + id;
          l[i].curatedPhotos.push({
            id,
            title: names[idx] || "",
            caption: "",
            image: u,
            alt: names[idx] || "",
            category: l[i].categories[0] ?? "Tourism",
          });
        });
      });
      if (firstPhotoKey) setOpenPhoto(firstPhotoKey);
      notify("info", `${urls.length} photo(s) added. Edit titles if needed, then save the draft.`);
    } catch (e) {
      notify("error", e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setUpBusy(null);
    }
  }

  return (
    <div className="space-y-3">
      <p className="rounded-xl bg-white p-3 text-[11px] text-ink-muted">With 5 or more collections the home page shows the sliding carousel. With fewer it shows a simple grid.</p>
      <div className={cn(card, "flex gap-2 !p-3")}>
        <input className={inputCls} placeholder="New collection name" value={title} onChange={(e) => setTitle(e.target.value)} />
        <button
          type="button"
          disabled={items.length >= 12}
          onClick={() => {
            if (!title.trim()) return notify("error", "Enter a collection name first.");
            const slug = uniqueSlug(title, items.map((x) => x.slug));
            update((l) => { l.push({ slug, title: title.trim(), subtitle: "", coverImage: PLACEHOLDER, coverAlt: "", categories: [], curatedPhotos: [] }); });
            setTitle("");
            toggle(slug);
          }}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-sm font-bold text-white disabled:opacity-40 lg:text-xs"
        ><Plus className="h-3.5 w-3.5" /> Add</button>
      </div>
      {items.map((c, i) => (
        <Collapse
          key={c.slug}
          title={c.title}
          subtitle={`${c.curatedPhotos.length} photos`}
          thumb={c.coverImage}
          open={open === c.slug}
          onToggle={() => toggle(c.slug)}
          actions={
            <div className="flex shrink-0 items-center">
              <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => update((l) => move(l, i, -1))} className="p-1.5 text-ink-muted disabled:opacity-25"><ArrowUp className="h-4 w-4" /></button>
              <button type="button" aria-label="Move down" disabled={i === items.length - 1} onClick={() => update((l) => move(l, i, 1))} className="p-1.5 text-ink-muted disabled:opacity-25"><ArrowDown className="h-4 w-4" /></button>
            </div>
          }
        >
          <ImageField label="Cover photo" value={c.coverImage} onChange={(v) => set(i, { coverImage: v })} />
          <TextField label="Cover photo description" value={c.coverAlt} onChange={(v) => set(i, { coverAlt: v })} />
          <TextField label="Title" value={c.title} onChange={(v) => set(i, { title: v })} />
          <TextField label="Sub-title" multiline rows={2} value={c.subtitle} onChange={(v) => set(i, { subtitle: v })} />
          <div>
            <span className={labelCls}>Also show Gallery-tab photos from these categories</span>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => {
                const on = c.categories.includes(cat);
                return (
                  <button key={cat} type="button" onClick={() => set(i, { categories: on ? c.categories.filter((x) => x !== cat) : [...c.categories, cat] })} className={cn("rounded-full border px-3 py-1.5 text-xs font-semibold", on ? "border-accent bg-accent-soft text-accent-dark" : "border-border-soft bg-white text-ink-muted")}>{cat}</button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className={labelCls}>Photos in this collection ({c.curatedPhotos.length}/30)</span>
              <label className={cn("inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border-soft px-3 py-1.5 text-xs font-bold hover:bg-surface-alt", (upBusy === c.slug || c.curatedPhotos.length >= 30) && "pointer-events-none opacity-50")}>
                <ImagePlus className="h-3.5 w-3.5" /> {upBusy === c.slug ? "Uploading…" : "Add photos"}
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => { addPhotos(i, e.target.files); e.target.value = ""; }} />
              </label>
            </div>
            <div className="space-y-2">
              {c.curatedPhotos.map((p, pi) => {
                const photoKey = c.slug + p.id;
                return (
                <Collapse
                  key={p.id}
                  title={p.title || "Untitled photo"}
                  subtitle={p.category}
                  thumb={p.image}
                  open={openPhoto === photoKey}
                  onToggle={() => setOpenPhoto((prev) => (prev === photoKey ? null : photoKey))}
                  actions={<button type="button" aria-label="Delete photo" onClick={async () => { if (await confirmDelete({ title: "Delete this photo?", message: p.title ? `"${p.title}" will be removed from "${c.title}".` : undefined })) { if (openPhoto === photoKey) setOpenPhoto(null); update((l) => { l[i].curatedPhotos.splice(pi, 1); }); } }} className="shrink-0 p-2 text-red-600"><Trash2 className="h-4 w-4" /></button>}
                >
                  <ImageField label="Photo" value={p.image} onChange={(v) => update((l) => { l[i].curatedPhotos[pi].image = v; })} />
                  <TextField label="Title" value={p.title} onChange={(v) => update((l) => { l[i].curatedPhotos[pi].title = v; })} />
                  <TextField label="Caption" multiline rows={2} value={p.caption} onChange={(v) => update((l) => { l[i].curatedPhotos[pi].caption = v; })} />
                  <TextField label="Description (for screen readers)" value={p.alt} onChange={(v) => update((l) => { l[i].curatedPhotos[pi].alt = v; })} />
                  <div>
                    <label className={labelCls}>Category</label>
                    <select className={inputCls} value={p.category} onChange={(e) => update((l) => { l[i].curatedPhotos[pi].category = e.target.value as GalleryCategory; })}>
                      {CATEGORIES.map((cat) => <option key={cat}>{cat}</option>)}
                    </select>
                  </div>
                </Collapse>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            disabled={items.length <= 1}
            onClick={async () => { if (await confirmDelete({ title: `Delete "${c.title}"?`, message: "The collection disappears from the site once you publish." })) update((l) => { l.splice(i, 1); }); }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-red-600 disabled:opacity-40"
          ><Trash2 className="h-3.5 w-3.5" /> {items.length <= 1 ? "Keep at least 1 collection" : "Delete collection"}</button>
        </Collapse>
      ))}
    </div>
  );
}
