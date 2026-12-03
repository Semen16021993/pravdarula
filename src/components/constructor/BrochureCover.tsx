import { BROCHURE_COVERS } from "@/lib/brochure-covers";
import { MATERIALS, type MaterialId } from "@/lib/document-delivery";
import { cn } from "@/lib/utils";

export function BrochureCover({ id, className }: { id: MaterialId; className?: string }) {
  return <img src={BROCHURE_COVERS[id]} alt={`Обложка: ${MATERIALS[id].title}`} loading="lazy" width={600} height={849}
    className={cn("aspect-[1/1.414] w-14 shrink-0 rounded-md border border-border bg-muted object-cover object-top shadow-soft sm:w-16", className)} />;
}
