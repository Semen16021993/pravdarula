import type { ReactNode } from "react";
import { MATERIALS, type MaterialId } from "@/lib/document-delivery";
import { documentBlob, fileName, type FormData } from "@/lib/docgen";
import { FileDownloadButton } from "./FileDownloadButton";
import { MaterialDownloads } from "./MaterialDownloads";

export function ComplexDownloads({ materials, form, archive }: { materials: MaterialId[]; form: FormData; archive: ReactNode }) {
  const instruction = MATERIALS.preparation;
  return <aside className="min-w-0">
    <div className="panel">
      <h3 className="text-lg font-bold">Письменная инструкция</h3>
      <p className="mt-1 text-sm text-muted-foreground">{instruction.title}</p>
      <div className="mt-4">
        <FileDownloadButton className="w-full" label="Скачать инструкцию" name={fileName(instruction.title, ".pdf")} generate={() => documentBlob("preparation", "pdf", form)} />
      </div>
      <div className="mt-3">{archive}</div>
    </div>
    <MaterialDownloads ids={materials.filter((id) => id !== "preparation")} form={form} />
  </aside>;
}