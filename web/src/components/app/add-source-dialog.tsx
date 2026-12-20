"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { AlertCircle, CheckCircle2, FileText, FileUp, Globe, Loader2, Plus, TextQuote, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Notice, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

type Tab = "files" | "urls" | "text";
type ItemStatus = "pending" | "uploading" | "done" | "error";
type QueuedFile = { id: string; file: File; status: ItemStatus; error?: string };

const MAX_BYTES = 25 * 1024 * 1024;
const ACCEPT = ".pdf,.txt,.md,.markdown,application/pdf,text/plain,text/markdown";

function validate(file: File): string | undefined {
  const name = file.name.toLowerCase();
  const ok = [".pdf", ".txt", ".md", ".markdown"].some((ext) => name.endsWith(ext));
  if (!ok) return "Only PDF, .txt and .md files are supported";
  if (file.size > MAX_BYTES) return "Larger than 25 MB";
  if (file.size === 0) return "File is empty";
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

async function postSource(chatbotId: string, fields: Record<string, string | File>): Promise<string | null> {
  const fd = new FormData();
  fd.set("chatbotId", chatbotId);
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  try {
    const res = await fetch("/api/sources", { method: "POST", body: fd });
    if (res.ok) return null;
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    return j.error ?? `Failed (${res.status})`;
  } catch {
    return "Network error";
  }
}

export function AddSourceDialog({ chatbotId }: { chatbotId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("files");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Files tab
  const [queue, setQueue] = useState<QueuedFile[]>([]);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  // URLs / text tabs
  const [urls, setUrls] = useState("");
  const [textName, setTextName] = useState("");
  const [textContent, setTextContent] = useState("");

  function reset() {
    setQueue([]);
    setUrls("");
    setTextName("");
    setTextContent("");
    setError(null);
    setBusy(false);
  }

  function close() {
    if (busy) return;
    setOpen(false);
    reset();
  }

  function addFiles(list: FileList | File[]) {
    const incoming = Array.from(list);
    setQueue((prev) => {
      const seen = new Set(prev.map((q) => `${q.file.name}:${q.file.size}`));
      const added: QueuedFile[] = [];
      for (const file of incoming) {
        const key = `${file.name}:${file.size}`;
        if (seen.has(key)) continue; // same file picked twice
        seen.add(key);
        const problem = validate(file);
        added.push({ id: crypto.randomUUID(), file, status: problem ? "error" : "pending", error: problem });
      }
      return [...prev, ...added];
    });
  }

  const patch = (id: string, p: Partial<QueuedFile>) => setQueue((prev) => prev.map((q) => (q.id === id ? { ...q, ...p } : q)));

  async function uploadFiles() {
    const todo = queue.filter((q) => q.status === "pending");
    if (todo.length === 0) return;
    setBusy(true);
    let ok = 0;
    let failed = 0;
    for (const item of todo) {
      patch(item.id, { status: "uploading" });
      const err = await postSource(chatbotId, { type: "file", file: item.file });
      if (err) {
        failed++;
        patch(item.id, { status: "error", error: err });
      } else {
        ok++;
        patch(item.id, { status: "done" });
        router.refresh(); // the list fills in while the rest upload
      }
    }
    setBusy(false);
    finish(ok, failed, "file");
  }

  async function addUrls() {
    const list = Array.from(new Set(urls.split(/\s+/).map((u) => u.trim()).filter(Boolean)));
    if (list.length === 0) return setError("Enter at least one URL.");
    if (list.length > 25) return setError("Add up to 25 URLs at a time.");
    setBusy(true);
    setError(null);
    let ok = 0;
    const problems: string[] = [];
    for (const url of list) {
      const err = await postSource(chatbotId, { type: "url", url });
      if (err) problems.push(err);
      else ok++;
    }
    setBusy(false);
    if (ok) router.refresh();
    if (problems.length) {
      setError(problems.slice(0, 3).join(" "));
      if (ok) toast.info(`${ok} page${ok > 1 ? "s" : ""} added`, "The dialog says what went wrong with the rest.");
      return;
    }
    finish(ok, 0, "page");
  }

  async function addText() {
    setBusy(true);
    setError(null);
    const err = await postSource(chatbotId, { type: "text", name: textName, content: textContent });
    setBusy(false);
    if (err) return setError(err);
    router.refresh();
    finish(1, 0, "source");
  }

  function finish(ok: number, failed: number, noun: string) {
    if (ok > 0 && failed === 0) {
      toast.success(`${ok} ${noun}${ok > 1 ? "s" : ""} added`, "Being read now. Ready to answer from in a few seconds.");
      setOpen(false);
      reset();
    } else if (ok > 0) {
      toast.info(`${ok} added, ${failed} failed`, "Fix or remove the failed files and try again.");
    }
  }

  const pending = queue.filter((q) => q.status === "pending").length;
  const allDone = queue.length > 0 && queue.every((q) => q.status === "done");

  const tabs = [
    { id: "files", label: "Files", icon: FileUp },
    { id: "urls", label: "Web pages", icon: Globe },
    { id: "text", label: "Text", icon: TextQuote },
  ] as const;

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus className="size-4" /> Add sources
      </Button>

      <Modal
        open={open}
        onClose={close}
        dismissable={!busy}
        title="Add sources"
        footer={
          <>
            <Button variant="ghost" onClick={close} disabled={busy}>
              {allDone ? "Close" : "Cancel"}
            </Button>
            {tab === "files" && (
              <Button onClick={uploadFiles} loading={busy} disabled={pending === 0}>
                {pending > 0 ? `Upload ${pending} file${pending > 1 ? "s" : ""}` : "Upload"}
              </Button>
            )}
            {tab === "urls" && (
              <Button onClick={addUrls} loading={busy} disabled={!urls.trim()}>
                Add pages
              </Button>
            )}
            {tab === "text" && (
              <Button onClick={addText} loading={busy} disabled={textContent.trim().length < 20}>
                Add text
              </Button>
            )}
          </>
        }
      >
        <div className="grid grid-cols-3 gap-1 rounded-2xl bg-surface-2 p-1" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              disabled={busy}
              onClick={() => {
                setTab(t.id);
                setError(null);
              }}
              className={cn(
                "flex h-11 items-center justify-center gap-2 rounded-xl text-[15px] transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring",
                tab === t.id ? "bg-brand font-[620] text-brand-fg shadow-soft" : "font-[480] text-fg-2 hover:bg-surface-3 hover:text-fg",
              )}
            >
              <t.icon className="size-[18px]" strokeWidth={2} /> {t.label}
            </button>
          ))}
        </div>

        <div className="mt-5 space-y-4">
          {tab === "files" && (
            <>
              <input
                ref={inputRef}
                type="file"
                multiple
                accept={ACCEPT}
                className="hidden"
                tabIndex={-1}
                aria-label="Files"
                data-testid="file-input"
                onChange={(e) => {
                  if (e.target.files?.length) addFiles(e.target.files);
                  e.target.value = ""; // allow picking the same file again later
                }}
              />
              <div
                role="button"
                tabIndex={0}
                data-autofocus
                onClick={() => inputRef.current?.click()}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
                }}
                className={cn(
                  "flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed px-4 py-10 text-center transition-colors",
                  "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring",
                  dragging ? "border-brand bg-brand-soft" : "border-line-strong hover:border-brand hover:bg-brand-soft",
                )}
              >
                <span className="flex size-14 items-center justify-center rounded-2xl bg-brand text-brand-fg shadow-soft">
                  <FileUp className="size-7" strokeWidth={2} />
                </span>
                <span className="mt-4 text-[17px] font-[620] text-fg">Drop files here, or click to choose</span>
                <span className="mt-1 text-[15px] text-fg-3">PDF, .txt or .md, up to 25 MB each</span>
              </div>

              {queue.length > 0 && (
                <ul className="max-h-56 divide-y divide-line overflow-y-auto rounded-2xl border border-line">
                  {queue.map((q) => (
                    <li key={q.id} className="flex items-center gap-3 px-4 py-2.5">
                      <FileText className="size-4 shrink-0 text-fg-3" strokeWidth={2} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[15px] font-[600] text-fg">{q.file.name}</div>
                        <div className={cn("text-sm", q.status === "error" ? "text-danger-text" : "text-fg-3")}>
                          {q.status === "error" ? q.error : formatSize(q.file.size)}
                        </div>
                      </div>
                      {q.status === "uploading" && <Loader2 className="size-4 shrink-0 animate-spin text-brand-text" />}
                      {q.status === "done" && <CheckCircle2 className="size-4 shrink-0 text-ok" />}
                      {q.status === "error" && <AlertCircle className="size-4 shrink-0 text-danger" />}
                      {(q.status === "pending" || q.status === "error") && !busy && (
                        <button
                          type="button"
                          onClick={() => setQueue((prev) => prev.filter((x) => x.id !== q.id))}
                          className="rounded-lg p-1.5 text-fg-3 transition-colors hover:bg-surface-3 hover:text-fg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring"
                          aria-label={`Remove ${q.file.name}`}
                        >
                          <X className="size-4" strokeWidth={2.25} />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {tab === "urls" && (
            <Field
              label="Page URLs"
              hint="One per line. Readable text is extracted (menus, scripts and footers are dropped). Google Docs links work when the document is shared as “Anyone with the link”."
            >
              <Textarea
                value={urls}
                onChange={(e) => setUrls(e.target.value)}
                rows={5}
                placeholder={"https://docs.example.com/faq\nhttps://docs.google.com/document/d/…/edit"}
                className="font-mono text-sm"
              />
            </Field>
          )}

          {tab === "text" && (
            <>
              <Field label="Name">
                <Input value={textName} onChange={(e) => setTextName(e.target.value)} placeholder="Refund policy" />
              </Field>
              <Field label="Content" hint="At least 20 characters.">
                <Textarea value={textContent} onChange={(e) => setTextContent(e.target.value)} rows={7} placeholder="Paste anything: policies, FAQs, product notes…" />
              </Field>
            </>
          )}

          {error && (
            <Notice tone="danger" role="alert">
              {error}
            </Notice>
          )}
        </div>
      </Modal>
    </>
  );
}
