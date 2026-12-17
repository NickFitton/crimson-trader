import { useRef, useState } from "react";
import { Dialog } from "radix-ui";
import { IconUpload, IconX, IconFileCheck } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { traders } from "../data/traders";
import type { PriceSnapshot } from "../lib/storage";

export function SaveImport({
  current,
  onApply,
}: {
  current: PriceSnapshot | null;
  onApply: (snapshot: PriceSnapshot | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<PriceSnapshot | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const summary = preview ?? current;
  async function read(file?: File) {
    if (!file || busy) return;
    setBusy(true);
    setError("");
    setPreview(null);
    try {
      const { importSave } = await import("../lib/saveImport");
      const result = await importSave(file);
      setPreview({ ...result, importedAt: Date.now() });
    } catch {
      setError("Couldn’t read prices. Choose an intact version 2 save.save from a game slot.");
    } finally {
      setBusy(false);
    }
  }
  function apply(next: PriceSnapshot | null) {
    try {
      onApply(next);
      setOpen(false);
    } catch {
      setError("Couldn’t store prices. Check your browser’s storage settings.");
    }
  }
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        if (!busy) {
          setOpen(value);
          setPreview(null);
          setError("");
          setDrag(false);
        }
      }}
    >
      <Dialog.Trigger asChild>
        <Button variant="outline" size="sm">
          <IconUpload />
          {current ? `Save · ${current.matched}/${traders.length}` : "Import save"}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/60" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-[61] w-[min(26rem,92vw)] max-h-[90dvh] -translate-x-1/2 -translate-y-1/2 space-y-4 overflow-y-auto border bg-background p-5 text-sm text-foreground shadow-xl">
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-base font-semibold">Import trading prices</Dialog.Title>
            <Dialog.Close asChild>
              <Button disabled={busy} variant="ghost" size="icon-sm" aria-label="Close">
                <IconX />
              </Button>
            </Dialog.Close>
          </div>
          <Dialog.Description className="text-xs text-muted-foreground">
            Your save stays on this device. Only the extracted trading data is stored in this
            browser.
          </Dialog.Description>
          <input
            hidden
            type="file"
            accept=".save"
            ref={input}
            onChange={(e) => {
              void read(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <button
            disabled={busy}
            onClick={() => input.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              void read(e.dataTransfer.files[0]);
            }}
            className={`flex w-full cursor-pointer flex-col items-center gap-2 border border-dashed py-6 hover:bg-muted ${drag ? "border-primary bg-muted" : "border-muted-foreground/60"}`}
          >
            <IconUpload className="size-6" />
            <span className="font-medium">
              {busy ? "Reading prices…" : "Choose or drop save.save"}
            </span>
            <span className="text-xs text-muted-foreground">
              Select the file inside your latest save slot
            </span>
          </button>
          {error && (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}
          {summary && (
            <div aria-live="polite" className="space-y-2 bg-muted p-3 text-xs">
              <div className="flex items-center gap-2 font-semibold">
                <IconFileCheck className="size-4" />
                {preview ? "Ready to import" : "Last import"} · {summary.prices.toLocaleString()}{" "}
                prices
              </div>
              <p>
                {summary.matched} traders matched · {traders.length - summary.matched} unmatched
              </p>
              {!preview && <p>{new Date(summary.importedAt).toLocaleString()}</p>}
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            Prices are matched by store and item slot. Stock and purchase limits use catalogue
            values. Check quantities in game.
          </p>
          {preview && (
            <p className="text-xs">
              {current
                ? "This replaces the previous import and its edits."
                : "Manual entries are set aside until you remove the import."}
            </p>
          )}
          <div className="flex justify-end gap-2">
            {current && !preview && (
              <Button disabled={busy} variant="outline" onClick={() => apply(null)}>
                Remove import &amp; restore manual prices
              </Button>
            )}
            {preview && (
              <>
                <Dialog.Close asChild>
                  <Button variant="outline">Cancel</Button>
                </Dialog.Close>
                <Button onClick={() => apply(preview)}>Apply prices</Button>
              </>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
