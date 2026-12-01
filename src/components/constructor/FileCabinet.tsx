import { useState } from "react";
import { ChevronDown, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DOCS } from "@/lib/catalog";
import { documentBlob, fileName, type FormData } from "@/lib/docgen";
import { FileDownloadButton } from "./FileDownloadButton";

export type CabinetSection = { label?: string; docs: string[] };

/** Стопка карточек в стиле Apple Wallet: видны верхушки, нажатая карточка выезжает целиком. */
export function FileCabinet({ sections, form }: { sections: CabinetSection[]; form: FormData }) {
  const [open, setOpen] = useState<string | null>(null);
  let n = 0;
  return (
    <div className="min-w-0 space-y-8">
      {sections.filter((s) => s.docs.length).map((sec, si) => (
        <div key={si}>
          {sec.label && <p className="mb-3 text-sm font-bold uppercase tracking-wide text-primary">{sec.label}</p>}
          <ul className="wallet">
            {sec.docs.map((id) => {
              n += 1;
              const active = open === id;
               const doc = DOCS[id];
               if (!doc) return null;
               return (
                <li key={id} className="wallet-card" data-tone={n % 4} data-open={active}>
                  <Button variant="ghost" className="wallet-toggle grid h-auto w-full grid-cols-[auto_minmax(0,1fr)_auto] gap-2 rounded-md p-0 text-left text-inherit hover:bg-transparent hover:text-inherit" aria-label={doc.title} aria-expanded={active} onClick={() => setOpen(active ? null : id)}>
                    <span className="wallet-num shrink-0">№ {String(n).padStart(2, "0")}</span>
                    <span className="min-w-0 truncate text-base font-bold sm:text-lg">{doc.title}</span>
                    <ChevronDown className="wallet-chevron size-5 shrink-0 transition-transform" />
                  </Button>
                  <div className="wallet-body">
                    <FileText className="size-10 opacity-90" />
                    <h3 className="mt-3 text-xl font-bold leading-snug sm:text-2xl">{doc.title}</h3>
                        <div className="mt-6 flex flex-wrap gap-2">
                          <FileDownloadButton variant="secondary" label="DOCX" name={fileName(doc.title, ".docx")} generate={() => documentBlob(id, "docx", form)} />
                          <FileDownloadButton variant="outline" className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground" label="PDF" name={fileName(doc.title, ".pdf")} generate={() => documentBlob(id, "pdf", form)} />
                        </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
