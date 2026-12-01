import { MATERIALS, type MaterialId } from "@/lib/document-delivery";
import { documentBlob, fileName, type FormData } from "@/lib/docgen";
import { FileDownloadButton } from "./FileDownloadButton";

export function MaterialDownloads({ ids, form }: { ids: MaterialId[]; form: FormData }) {
  if (!ids.length) return null;
  return <section className="mt-8 min-w-0">
    <h3 className="text-xl font-bold">Материалы и образцы</h3>
    <ul className="mt-3 divide-y divide-border">
      {ids.map((id) => {
        const material = MATERIALS[id];
        return <li key={id} className="flex min-w-0 flex-wrap items-center justify-between gap-3 py-4">
          <p className="min-w-0 flex-1 basis-52 font-bold">{material.title}</p>
          <FileDownloadButton variant="outline" label={material.extension.toUpperCase()} name={fileName(material.title, `.${material.extension}`)} generate={() => documentBlob(id, material.extension, form)} />
        </li>;
      })}
    </ul>
  </section>;
}