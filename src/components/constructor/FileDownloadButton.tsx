import { useState } from "react";
import { Download, Loader2, type LucideIcon } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { deliverBlob, saveBlob } from "@/lib/docgen";

/** Mobile sharing needs a second tap after asynchronous file preparation. */
export function FileDownloadButton({ generate, name, label, icon: Icon = Download, ...props }: {
  generate: () => Promise<Blob>; name: string; label: string; icon?: LucideIcon;
} & Pick<ButtonProps, "variant" | "className" | "size">) {
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState<Blob | null>(null);
  const [error, setError] = useState("");
  const go = async () => {
    if (busy) return;
    if (ready) { await deliverBlob(ready, name); setReady(null); return; }
    setBusy(true); setError("");
    try {
      const blob = await generate();
      if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [new File([blob], name, { type: blob.type })] })) setReady(blob);
      else saveBlob(blob, name);
    } catch (error) { setError(error instanceof Error ? error.message : "Не удалось скачать файл. Попробуйте ещё раз."); }
    finally { setBusy(false); }
  };
  return <div className="min-w-0">
    <Button {...props} disabled={busy} onClick={() => { void go(); }} title={name}>
      {busy ? <Loader2 className="animate-spin" /> : <Icon />}
      {busy ? "Подготовка…" : ready ? "Сохранить файл" : label}
    </Button>
    {error && <p role="alert" className="mt-2 max-w-full text-sm text-destructive">{error}</p>}
  </div>;
}