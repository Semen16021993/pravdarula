import { AlignmentType, BorderStyle, Document, LineRuleType, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from "docx";
import { documentFields, FIELD_HINTS } from "./document-fields";
import { decodeAsset, loadDocumentAsset } from "./document-assets";
import { deliveryFor, MATERIALS, type MaterialId, type DocumentAsset } from "./document-delivery";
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
function build(children: (Paragraph | Table)[]) {
  return new Document({ sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 680, bottom: 680, left: 964, right: 964 } } }, children }] });
}

/** Full owner-provided wording, populated by explicit questionnaire fields. */
export async function buildDoc(id: string, f: FormData, asset?: DocumentAsset) {
  const source = (asset ?? await loadDocumentAsset(id)).template;
  if (!source) throw new Error("Для комплекта скачайте входящие в него материалы.");
  const doc = new DOMParser().parseFromString(source, "text/html");
  const values = documentFields(f);
  for (const field of doc.querySelectorAll("[data-field],[data-key]")) {
    const key = field.getAttribute("data-field") ?? field.getAttribute("data-key") ?? "";
    const value = values[key]?.trim();
    const original = field.textContent?.trim() ?? "";
    field.textContent = value || original || "________________";
    if (!value && !field.parentElement?.querySelector("small") && FIELD_HINTS[key]) {
      const hint = doc.createElement("small");
      hint.textContent = ` (${FIELD_HINTS[key]})`;
      field.append(hint);
    }
  }
  // Signature, registration address and all other handwriting-only fields stay blank.
  for (const field of doc.querySelectorAll(".ruled,.value")) {
    if (!field.textContent?.trim()) field.textContent = "________________";
  }
  const paragraphs: (Paragraph | Table)[] = [];
  const inline = (node: Node, small = false, bold = false): TextRun[] => {
    if (node.nodeType === 3) return [new TextRun({ text: node.textContent?.replace(/\s+/g, " ") ?? "", font: "Times New Roman", size: small ? 16 : 24, italics: small, bold })];
    if (!(node instanceof Element)) return [];
    return [...node.childNodes].flatMap((child) => inline(child, small || node.tagName === "SMALL", bold || /^H[123]$/.test(node.tagName)));
  };
  const paragraph = (element: Element, alignment: typeof AlignmentType[keyof typeof AlignmentType] = AlignmentType.JUSTIFIED) => {
    const headerField = element.parentElement?.tagName === "HEADER" && element.tagName === "DIV";
    const children = headerField ? [...element.children].flatMap((child, index) => [
      ...(index ? [new TextRun({ break: 1 })] : []), ...inline(child),
    ]) : inline(element);
    return new Paragraph({ alignment, spacing: { after: /^H[12]$/.test(element.tagName) ? 120 : 60, line: 260 }, children });
  };
  const append = (element: Element, alignment: typeof AlignmentType[keyof typeof AlignmentType] = AlignmentType.JUSTIFIED) => {
    if (element.textContent?.trim()) paragraphs.push(paragraph(element, alignment));
  };
  const table = (elements: Element[]) => {
    const border = { style: BorderStyle.NONE, size: 0 };
    return new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: {
      top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border,
    }, rows: [new TableRow({ children: elements.map((element) => new TableCell({
      children: [...element.children].length ? [...element.children].map((child) => paragraph(child, AlignmentType.LEFT)) : [paragraph(element, AlignmentType.LEFT)],
    })) })] });
  };
  if (doc.querySelector("svg")) {
    const groups = new Map<number, Element[]>();
    for (const element of doc.querySelectorAll("svg text")) {
      const y = Number(element.getAttribute("y"));
      if (!element.textContent?.trim()) continue;
      groups.set(y, [...(groups.get(y) ?? []), element]);
    }
    const lines = [...groups.entries()].sort(([a], [b]) => a - b);
    lines.forEach(([y, elements], index) => {
      const first = elements[0];
      if (!first) return;
      const nextY = lines[index + 1]?.[0] ?? y + 15;
      const size = Number(first.getAttribute("font-size")) || 12;
      paragraphs.push(new Paragraph({
        alignment: elements.every((e) => e.getAttribute("text-anchor") === "end") ? AlignmentType.RIGHT : first.getAttribute("text-anchor") === "middle" ? AlignmentType.CENTER : AlignmentType.LEFT,
        spacing: { after: 0, line: Math.max(9, nextY - y) * 20, lineRule: LineRuleType.EXACT },
        children: elements.flatMap((element, i) => [new TextRun({ text: (i ? "  " : "") + (element.textContent ?? ""), font: "Times New Roman", size: size * 2, italics: element.getAttribute("font-style") === "italic", bold: element.getAttribute("font-weight") === "700" })]),
      }));
    });
  } else {
    const visit = (element: Element) => {
      if (["STYLE", "SCRIPT", "META", "TITLE"].includes(element.tagName)) return;
      if (element.classList.contains("row") || element.tagName === "FOOTER") {
        paragraphs.push(table([...element.children]));
        return;
      }
      if (["P", "H1", "H2", "H3", "LI"].includes(element.tagName) || element.classList.contains("line") || element.parentElement?.tagName === "HEADER") {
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

export async function download(doc: Document | Promise<Document>, name: string) {
  saveBlob(await Packer.toBlob(await doc), fileName(name, ".docx"));
}

type FieldLayout = { key: string; kind: string; page: number; x: number; width: number; baseline: number; align?: string; top?: number; bottom?: number; size?: number };

/** Original vector PDF + explicit values: original legal text and page count are preserved. */
export async function buildPdfBytes(id: string, f: FormData, suppliedAsset?: DocumentAsset): Promise<Uint8Array> {
  const [{ PDFDocument, rgb }, fontkit, asset] = await Promise.all([
    import("pdf-lib"), import("@pdf-lib/fontkit").then((m) => m.default), suppliedAsset ?? loadDocumentAsset(id),
  ]);
  if (!asset.pdf) throw new Error("PDF не найден.");
  const pdf = await PDFDocument.load(decodeAsset(asset.pdf));
  pdf.registerFontkit(fontkit);
  const response = await fetch("/fonts/LiberationSerif-Regular.ttf");
  if (!response.ok) throw new Error("Не удалось загрузить шрифт документа.");
  const font = await pdf.embedFont(await response.arrayBuffer(), { subset: true });
  const values = documentFields(f);
  const fields = (layouts as unknown as Record<string, FieldLayout[]>)[id] ?? [];
  const overflow: { label: string; value: string }[] = [];
  for (const field of fields) {
    const value = values[field.key];
    if (!value) continue; // empty: original line and printed hint stay for handwriting
    const page = pdf.getPage(Math.min(field.page, pdf.getPageCount() - 1));
    const H = page.getHeight();
    let text = value;
    let size = Math.min(12, field.width / font.widthOfTextAtSize(text, 1));
    let width = field.width;
    let x0 = field.x;
    if (size < 10 && field.kind === "inline" && field.key === "courtName" && (field.top ?? 99) < 40) {
      // court name opening the page has an empty row to its left: grow leftwards before giving up
      width = Math.max(field.width, field.x + field.width - 250); x0 = field.x + field.width - width;
      size = Math.min(12, width / font.widthOfTextAtSize(text, 1));
    } else if (size < 10 && field.kind !== "inline" && field.align === "right") {
      // header lines sit alone in the right column: grow leftwards toward the margin before giving up
      width = Math.max(field.width, field.x + field.width - 300);
      size = Math.min(12, width / font.widthOfTextAtSize(text, 1));
    }
    if (size < 8) {
      const label = FIELD_HINTS[field.key] ?? field.key;
      let entry = overflow.findIndex((item) => item.value === value && item.label === label);
      if (entry < 0) { entry = overflow.length; overflow.push({ label, value }); }
      text = `См. дополнение ${entry + 1}`;
      size = Math.min(12, field.width / font.widthOfTextAtSize(text, 1));
    }
    const w = font.widthOfTextAtSize(text, size);
    if (field.kind === "inline" && field.top !== undefined && field.bottom !== undefined) {
      page.drawRectangle({ x: x0 - 0.5, y: H - field.bottom - 0.5, width: width + 1, height: field.bottom - field.top + 1, color: rgb(1, 1, 1) });
      page.drawText(text, { x: x0 + (width - w) / 2, y: H - field.baseline, size, font });
    } else {
      const x = field.align === "right" ? field.x + field.width - w : field.align === "center" ? field.x + (field.width - w) / 2 : field.x;
      page.drawText(text, { x, y: H - field.baseline, size, font });
    }
  }
  if (overflow.length) {
    let page = pdf.addPage([595.28, 841.89]); let y = 794;
    page.drawText("Дополнение к документу", { x: 47, y, size: 14, font }); y -= 28;
    for (const [index, item] of overflow.entries()) {
      const text = `${index + 1}. ${item.label}: ${item.value}`;
      let line = "";
      const write = () => {
        if (y < 47) { page = pdf.addPage([595.28, 841.89]); y = 794; }
        page.drawText(line, { x: 47, y, size: 12, font }); y -= 16; line = "";
      };
      for (const character of text) {
        if (font.widthOfTextAtSize(line + character, 12) > 501) write();
        line += character;
      }
      if (line) write();
      y -= 12;
    }
  }
  return pdf.save();
}

export async function documentBlob(id: string, format: "docx" | "pdf", f: FormData, suppliedAsset?: DocumentAsset): Promise<Blob> {
  const asset = suppliedAsset ?? await loadDocumentAsset(id);
  if (id in MATERIALS) {
    if (!asset.file) throw new Error("Материал не найден.");
    const material = MATERIALS[id as MaterialId];
    return new Blob([decodeAsset(asset.file) as BlobPart], { type: material.extension === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  }
  if (format === "docx") return Packer.toBlob(await buildDoc(id, f, asset));
  return new Blob([await buildPdfBytes(id, f, asset) as BlobPart], { type: "application/pdf" });
}

export async function buildZip(ids: string[], f: FormData, opts?: { instruction?: Stage | undefined; archiveName?: string | undefined }): Promise<Blob> {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const delivery = deliveryFor({ mode: opts?.instruction ? "complex" : "single", docs: ids });
  for (const id of delivery.templates) {
    const doc = DOCS[id];
    if (!doc) continue;
    const asset = await loadDocumentAsset(id);
    zip.file(fileName(doc.title, ".docx"), await documentBlob(id, "docx", f, asset));
    zip.file(fileName(doc.title, ".pdf"), await documentBlob(id, "pdf", f, asset));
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
