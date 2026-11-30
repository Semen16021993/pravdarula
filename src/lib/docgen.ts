import { AlignmentType, Document, Packer, Paragraph, TextRun } from "docx";
import { TEMPLATES } from "./document-templates";
import { documentFields, FIELD_HINTS } from "./document-fields";
import { decodeAsset, loadDocumentAsset } from "./document-assets";
import { deliveryFor, MATERIALS, type MaterialId } from "./document-delivery";
import layouts from "./document-templates/layouts.json";
import { DOCS, ROADMAP, type Stage } from "./catalog";

export interface FormData {
  fio: string; phone: string; email: string; address: string; birthYear: string;
  carNumber: string; accidentDate: string; accidentPlace: string; accidentTime: string;
  victim: string; gibddName: string; gibddAddress: string; courtName: string; courtAddress: string;
  passport: string;
}

export const emptyForm: FormData = {
  fio: "", phone: "", email: "", address: "", birthYear: "", carNumber: "", accidentDate: "",
  accidentPlace: "", accidentTime: "", victim: "", gibddName: "", gibddAddress: "", courtName: "",
  courtAddress: "", passport: "",
};

/** Empty form values remain handwriting rules, never technical placeholders. */
export function v(value: string, hint: string): string {
  return value.trim() || `________________ (${hint.toLowerCase()})`;
}

const run = (text: string, bold = false) => new TextRun({ text, bold, font: "Times New Roman", size: 24 });
function build(children: Paragraph[]) {
  return new Document({ sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 680, bottom: 680, left: 964, right: 964 } } }, children }] });
}

/** Full owner-provided wording, populated by explicit questionnaire fields. */
export function buildDoc(id: string, f: FormData) {
  const source = TEMPLATES[id];
  if (!source) throw new Error("Для комплекта скачайте входящие в него материалы.");
  const doc = new DOMParser().parseFromString(source, "text/html");
  const values = documentFields(f);
  for (const field of doc.querySelectorAll("[data-field],[data-key]")) {
    const key = field.getAttribute("data-field") ?? field.getAttribute("data-key") ?? "";
    const value = values[key]?.trim();
    const original = field.textContent?.trim() ?? "";
    field.textContent = value || original || "________________";
    if (!value && !field.parentElement?.querySelector("small") && FIELD_HINTS[key]) {
      field.append(` (${FIELD_HINTS[key]})`);
    }
  }
  const paragraphs: Paragraph[] = [];
  const append = (element: Element, alignment: typeof AlignmentType[keyof typeof AlignmentType] = AlignmentType.JUSTIFIED) => {
    const text = element.textContent?.replace(/\s+/g, " ").trim();
    if (text) paragraphs.push(new Paragraph({ alignment, spacing: { after: 80 }, children: [run(text, /^H[123]$/.test(element.tagName))] }));
  };
  if (doc.querySelector("svg")) {
    for (const element of doc.querySelectorAll("svg text")) {
      if (element.hasAttribute("data-field") || element.textContent?.trim()) append(element, element.getAttribute("text-anchor") === "end" ? AlignmentType.RIGHT : AlignmentType.LEFT);
    }
  } else {
    const visit = (element: Element) => {
      if (["STYLE", "SCRIPT", "META", "TITLE"].includes(element.tagName)) return;
      if (["P", "H1", "H2", "H3", "LI", "FOOTER"].includes(element.tagName) || element.classList.contains("row") || element.classList.contains("line") || element.parentElement?.tagName === "HEADER") {
        append(element, element.parentElement?.tagName === "HEADER" ? AlignmentType.RIGHT : /^H[12]$/.test(element.tagName) ? AlignmentType.CENTER : AlignmentType.JUSTIFIED);
        return;
      }
      for (const child of element.children) visit(child);
    };
    visit(doc.body);
  }
  return build(paragraphs);
}

export function buildInstruction(stage: Stage, f: FormData) {
  const ps: Paragraph[] = [
    new Paragraph({ alignment: AlignmentType.CENTER, children: [run("ПИСЬМЕННАЯ ИНСТРУКЦИЯ", true)] }),
    new Paragraph({ alignment: AlignmentType.CENTER, children: [run(`для ${v(f.fio, "ФИО")}`)] }),
    new Paragraph({ text: "" }),
  ];
  ROADMAP[stage].forEach((s, i) => {
    ps.push(new Paragraph({ children: [run(`Шаг ${i + 1}. ${s.title}`, true)] }));
    ps.push(new Paragraph({ children: [run(`${s.why} Когда: ${s.when.toLowerCase()}.`)] }));
    s.docs.forEach((d) => {
      const doc = DOCS[d];
      if (!doc) return;
      const to = doc.addressee === "gibdd" ? v(f.gibddName, "ПОДРАЗДЕЛЕНИЕ ГИБДД") : doc.addressee === "court" ? v(f.courtName, "СУД") : "передаётся потерпевшему";
      ps.push(new Paragraph({ indent: { left: 400 }, children: [run(`— ${doc.title}. Адресат: ${to}. Подача: лично под отметку о принятии на втором экземпляре или почтой с описью.`)] }));
    });
    ps.push(new Paragraph({ text: "" }));
  });
  return build(ps);
}

export const fileName = (name: string, ext: string) => name.replace(/[^\p{L}\p{N} ._-]/gu, "") + ext;

export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

/** Call synchronously on a ready-file button, preserving iOS user activation. */
export async function deliverBlob(blob: Blob, name: string) {
  const file = new File([blob], name, { type: blob.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; }
    catch (error) { if (error instanceof DOMException && error.name === "AbortError") return; }
  }
  saveBlob(blob, name);
}

export async function download(doc: Document, name: string) {
  saveBlob(await Packer.toBlob(doc), fileName(name, ".docx"));
}

type FieldLayout = { key: string; page: number; x: number; y: number; h: number; width: number; align: string; hint: string; size: number };

/** Original vector PDF + explicit values: original legal text and page count are preserved. */
export async function buildPdfBytes(id: string, f: FormData): Promise<Uint8Array> {
  const [{ PDFDocument, rgb }, fontkit, asset] = await Promise.all([
    import("pdf-lib"), import("@pdf-lib/fontkit").then((m) => m.default), loadDocumentAsset(id),
  ]);
  if (!asset.pdf) throw new Error("PDF не найден.");
  const pdf = await PDFDocument.load(decodeAsset(asset.pdf));
  pdf.registerFontkit(fontkit);
  const response = await fetch("/fonts/LiberationSerif-Regular.ttf");
  if (!response.ok) throw new Error("Не удалось загрузить шрифт документа.");
  const font = await pdf.embedFont(await response.arrayBuffer(), { subset: true });
  const values = documentFields(f);
  const fields = (layouts as Record<string, FieldLayout[]>)[id] ?? [];
  for (const field of fields) {
    const page = pdf.getPage(Math.min(field.page, pdf.getPageCount() - 1));
    const value = values[field.key];
    const size = 12;
    const width = Math.max(field.width, 30);
    if (value) {
      // Fit within the actual reserved rule. No truncation and no synthetic values.
      const words = value.split(/\s+/); const lines: string[] = []; let current = "";
      for (const word of words) {
        const next = current ? `${current} ${word}` : word;
        if (font.widthOfTextAtSize(next, size) > width && current) { lines.push(current); current = word; }
        else current = next;
      }
      if (current) lines.push(current);
      const lineHeight = 12;
      const start = Math.max(3, field.y - Math.max(0, lines.length - 1) * lineHeight);
      page.drawRectangle({ x: field.x, y: page.getHeight() - field.y - field.h + 1, width, height: Math.max(field.h, field.y - start + field.h) - 1, color: rgb(1, 1, 1) });
      lines.forEach((line, i) => {
        const textWidth = font.widthOfTextAtSize(line, size);
        const fitted = textWidth > width ? size * width / textWidth : size;
        const x = field.align === "right" ? field.x + width - font.widthOfTextAtSize(line, fitted) : field.align === "center" ? field.x + (width - font.widthOfTextAtSize(line, fitted)) / 2 : field.x;
        page.drawText(line, { x, y: page.getHeight() - start - i * lineHeight - 11, size: fitted, font });
      });
    } else if (field.key && !field.hint) {
      const hint = FIELD_HINTS[field.key];
      if (hint) {
        const text = `(${hint})`; const hintSize = Math.min(7, width / font.widthOfTextAtSize(text, 1));
        page.drawText(text, { x: field.x, y: page.getHeight() - field.y - field.h - 5, size: hintSize, font });
      }
    }
  }
  return pdf.save();
}

export async function documentBlob(id: string, format: "docx" | "pdf", f: FormData): Promise<Blob> {
  if (id in MATERIALS) {
    const asset = await loadDocumentAsset(id);
    if (!asset.file) throw new Error("Материал не найден.");
    const material = MATERIALS[id as MaterialId];
    return new Blob([decodeAsset(asset.file) as BlobPart], { type: material.extension === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  }
  if (format === "docx") return Packer.toBlob(buildDoc(id, f));
  return new Blob([await buildPdfBytes(id, f) as BlobPart], { type: "application/pdf" });
}

export async function buildZip(ids: string[], f: FormData, opts?: { instruction?: Stage | undefined; archiveName?: string | undefined }): Promise<Blob> {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const delivery = deliveryFor({ mode: opts?.instruction ? "complex" : "single", docs: ids });
  for (const id of delivery.templates) {
    const doc = DOCS[id];
    if (!doc) continue;
    zip.file(fileName(doc.title, ".docx"), await documentBlob(id, "docx", f));
    zip.file(fileName(doc.title, ".pdf"), await documentBlob(id, "pdf", f));
  }
  for (const id of delivery.materials) {
    const material = MATERIALS[id];
    zip.file(fileName(material.title, `.${material.extension}`), await documentBlob(id, material.extension, f));
  }
  if (opts?.instruction) zip.file("Инструкция Право Руля.docx", await Packer.toBlob(buildInstruction(opts.instruction, f)));
  return zip.generateAsync({ type: "blob", compression: "STORE" });
}

export async function downloadZip(ids: string[], f: FormData, opts?: { instruction?: Stage | undefined; archiveName?: string | undefined }) {
  saveBlob(await buildZip(ids, f, opts), fileName(opts?.archiveName ?? "Документы Право Руля", ".zip"));
}
export async function downloadPdf(id: string, f: FormData, name: string) {
  saveBlob(await documentBlob(id, "pdf", f), fileName(name, ".pdf"));
}
