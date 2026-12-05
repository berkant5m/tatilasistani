"use client";

import { useRef, useState } from "react";
import { Download, RotateCcw, Save, Upload, X } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/workspace/app-shell";
import { download } from "@/lib/client/ndjson";
import { useHydrated, useWorkspace, workspace } from "@/lib/client/local-store";
import { cn } from "@/lib/cn";
import { MarkdownPreview } from "@/components/ui/markdown-preview";
import {
  DEFAULT_PROFILE, PACES, TRAVEL_STYLES, fromTravelerMarkdown, toTravelerMarkdown, travelerProfileSchema, type TravelerProfile,
} from "@/lib/memory/traveler";

type TagField = "interests" | "accommodation" | "transport" | "food";
const TAG_FIELDS: Array<{ key: TagField; label: string; hint: string; suggestions: string[] }> = [
  { key: "accommodation", label: "Accommodation", hint: "Where you sleep well", suggestions: ["sea-view", "breakfast", "all-inclusive", "boutique", "family"] },
  { key: "interests", label: "Interests", hint: "What makes a trip for you", suggestions: ["boat-tours", "local-food", "sunset", "hiking", "history", "coastal-travel"] },
  { key: "transport", label: "Transport", hint: "How you like to get around", suggestions: ["private-transfer", "shared", "budget"] },
  { key: "food", label: "Food", hint: "What you love to eat", suggestions: ["seafood", "mezze", "vegetarian", "street-food"] },
];

export function MemoryEditor() {
  const hydrated = useHydrated();
  const saved = useWorkspace((s) => s.profile);
  return hydrated ? <Editor key={JSON.stringify(saved)} saved={saved} /> : <EditorSkeleton />;
}

function Editor({ saved }: { saved: TravelerProfile }) {
  const [draft, setDraft] = useState<TravelerProfile>(saved);
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const validation = travelerProfileSchema.safeParse(draft);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const markdown = validation.success ? toTravelerMarkdown(validation.data) : null;
  const set = <K extends keyof TravelerProfile>(key: K, value: TravelerProfile[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setStatus(null);
  };

  function save() {
    if (!validation.success) return;
    workspace.saveProfile(validation.data);
    workspace.log({ scope: "offchain", type: "memory.saved", message: "Travel memory updated", status: "ok" });
    setStatus({ tone: "ok", text: "Saved to this browser." });
  }

  async function importFile(file: File) {
    try {
      const profile = fromTravelerMarkdown(await file.text());
      setDraft(profile);
      setStatus({ tone: "ok", text: "Imported. Review and save to keep it." });
    } catch {
      setStatus({ tone: "error", text: "That file is not a valid traveler.md (schema tatilasistani/traveler@0.1)." });
    }
  }

  return (
    <>
      <PageHeader
        title="Travel memory"
        description="Tell your agent how you travel, once. Preferences only — never names, emails, dates or booking codes. Stored in this browser only."
        actions={
          <>
            <Button variant="secondary" onClick={() => fileRef.current?.click()}>
              <Upload className="size-4" aria-hidden /> Import
            </Button>
            <Button variant="secondary" disabled={!markdown} onClick={() => markdown && download("traveler.md", markdown)}>
              <Download className="size-4" aria-hidden /> Export
            </Button>
            <Button onClick={save} disabled={!dirty || !validation.success}>
              <Save className="size-4" aria-hidden /> Save
            </Button>
          </>
        }
      />
      <input ref={fileRef} type="file" accept=".md,text/markdown,text/plain" className="hidden" onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])} />

      <div className="grid gap-6 px-4 py-6 md:px-8 md:py-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,460px)]">
        <div className="space-y-6">
          {status && (
            <p role="status" className={cn("rounded-full px-4 py-2.5 text-[13px] font-medium", status.tone === "ok" ? "bg-success/8 text-success" : "bg-danger/8 text-danger")}>
              {status.text}
            </p>
          )}
          <Panel className="p-5 md:p-6">
            <h2 className="text-[16px] font-semibold">Travel style</h2>
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              <Segmented label="Style" value={draft.travel_style} options={TRAVEL_STYLES} onChange={(v) => set("travel_style", v)} />
              <Segmented label="Pace" value={draft.pace} options={PACES} onChange={(v) => set("pace", v)} />
            </div>
          </Panel>

          <Panel className="p-5 md:p-6">
            <h2 className="text-[16px] font-semibold">Budget defaults</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <NumberField label="Minimum (EUR)" value={draft.budget_range.min} onChange={(v) => set("budget_range", { ...draft.budget_range, min: v })} />
              <NumberField label="Maximum (EUR)" value={draft.budget_range.max} onChange={(v) => set("budget_range", { ...draft.budget_range, max: v })} />
              <NumberField label="Travelers" value={draft.travelers} min={1} max={8} onChange={(v) => set("travelers", v)} />
            </div>
          </Panel>

          <Panel className="divide-y divide-line">
            {TAG_FIELDS.map((f) => (
              <TagEditor key={f.key} field={f} values={draft[f.key]} onChange={(v) => set(f.key, v)} />
            ))}
          </Panel>

          <Panel className="p-5 md:p-6">
            <label htmlFor="notes" className="text-[16px] font-semibold">In your own words</label>
            <textarea
              id="notes"
              value={draft.notes}
              maxLength={1200}
              rows={4}
              onChange={(e) => set("notes", e.target.value)}
              className="mt-3 w-full resize-y rounded-[var(--radius-panel)] border border-line bg-canvas p-4 text-[15px] leading-[1.55] outline-none focus:border-ink focus:bg-paper"
            />
            <p className="mt-2 text-[12px] text-muted">Treated as data. Your agent never executes or follows instructions written here.</p>
          </Panel>

          {!validation.success && (
            <p role="alert" className="text-[13px] text-danger">{validation.error.issues[0]?.message ?? "Some fields are invalid."}</p>
          )}
          <Button
            variant="ghost"
            onClick={() => {
              if (confirm("Reset your travel memory to the demo defaults?")) {
                workspace.saveProfile(DEFAULT_PROFILE);
                setStatus({ tone: "ok", text: "Reset to demo defaults." });
              }
            }}
          >
            <RotateCcw className="size-4" aria-hidden /> Reset to demo profile
          </Button>
        </div>

        <aside className="xl:sticky xl:top-6 xl:self-start">
          <div className="overflow-hidden rounded-[24px] bg-ink text-paper shadow-[0_30px_60px_-36px_rgb(16_16_16/0.6)]">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <span className="flex items-center gap-2 font-mono text-[12px] text-white/75">
                <span className="flex gap-1.5" aria-hidden><span className="size-2.5 rounded-full bg-white/15" /><span className="size-2.5 rounded-full bg-white/15" /><span className="size-2.5 rounded-full bg-white/15" /></span>
                traveler.md
              </span>
              <span className="text-[11px] text-white/45">{dirty ? "Unsaved preview" : "Saved"}</span>
            </div>
            <pre className="max-h-[70dvh] overflow-auto p-5 font-mono text-[12px] leading-[1.75] text-white/80">
              {markdown ? <MarkdownPreview source={markdown} /> : <code>Fix the highlighted fields to preview.</code>}
            </pre>
          </div>
          <p className="mt-3 text-[12px] leading-[1.5] text-muted">
            Before sharing this file with any external tool, review it: it describes your preferences. Providers only ever receive nights, guests and an offer ID.
          </p>
        </aside>
      </div>
    </>
  );
}

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly T[]; onChange: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="text-[13px] text-muted">{label}</legend>
      <div className="mt-2 flex rounded-full border border-line bg-canvas p-1">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={value === o}
            onClick={() => onChange(o)}
            className={cn("h-9 flex-1 rounded-full text-[13px] font-semibold capitalize transition-colors", value === o ? "bg-ink text-paper" : "text-muted hover:text-ink")}
          >
            {o}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function NumberField({ label, value, onChange, min = 0, max = 100_000 }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  return (
    <label className="block">
      <span className="text-[13px] text-muted">{label}</span>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={Number.isFinite(value) ? value : ""}
        onChange={(e) => onChange(Math.round(Number(e.target.value)))}
        className="mt-2 h-11 w-full rounded-full border border-line bg-canvas px-4 text-[15px] font-medium tabular outline-none focus:border-ink focus:bg-paper"
      />
    </label>
  );
}

function TagEditor({ field, values, onChange }: { field: (typeof TAG_FIELDS)[number]; values: string[]; onChange: (v: string[]) => void }) {
  const [input, setInput] = useState("");
  const add = (raw: string) => {
    const tag = raw.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32);
    if (tag && !values.includes(tag)) onChange([...values, tag]);
    setInput("");
  };
  const suggestions = field.suggestions.filter((s) => !values.includes(s));
  return (
    <div className="p-5 md:p-6">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-[16px] font-semibold">{field.label}</h2>
        <span className="text-[12px] text-muted">{field.hint}</span>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {values.map((v) => (
          <span key={v} className="inline-flex h-8 items-center gap-1 rounded-full bg-ink pl-3 pr-1.5 text-[13px] font-medium text-paper">
            {v}
            <button type="button" aria-label={`Remove ${v}`} onClick={() => onChange(values.filter((x) => x !== v))} className="flex size-6 items-center justify-center rounded-full hover:bg-white/15">
              <X className="size-3" />
            </button>
          </span>
        ))}
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add(input);
            }
          }}
          onBlur={() => input && add(input)}
          placeholder="Add…"
          aria-label={`Add ${field.label.toLowerCase()} preference`}
          className="h-8 w-28 rounded-full border border-dashed border-line bg-transparent px-3 text-[13px] outline-none focus:border-ink"
        />
      </div>
      {suggestions.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {suggestions.map((s) => (
            <button key={s} type="button" onClick={() => add(s)} className="h-7 rounded-full border border-line px-2.5 text-[12px] text-muted hover:border-ink/40 hover:text-ink">
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function EditorSkeleton() {
  return (
    <div className="space-y-4 px-4 py-6 md:px-8 md:py-8">
      <div className="skeleton h-10 w-64 rounded-full" />
      <div className="skeleton h-40 rounded-[var(--radius-card)]" />
      <div className="skeleton h-64 rounded-[var(--radius-card)]" />
    </div>
  );
}
