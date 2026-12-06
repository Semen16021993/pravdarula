import type { ReactNode } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { LegalSection } from "@/lib/legal";
import { Button } from "@/components/ui/button";

export function LegalDialog({ title, sections, version, children }: { title: string; sections: LegalSection[]; version: string; children: ReactNode }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button asChild variant="link" className="legal-text-link">
          <span role="button" tabIndex={0} onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); }
          }}>{children}</span>
        </Button>
      </DialogTrigger>
      <DialogContent data-mobile-typography className="max-h-[85svh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <p className="text-xs text-muted-foreground">Редакция от {version.split("-").reverse().join(".")}</p>
        </DialogHeader>
        <div className="space-y-4 text-sm leading-relaxed">
          {sections.map((section, i) => (
            <div key={i} className="space-y-2">
              {section.title && <h3 className="font-semibold">{section.title}</h3>}
              {section.paragraphs.map((p, j) => <p key={j}>{p}</p>)}
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
