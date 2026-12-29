import jsPDF from "jspdf";

/**
 * PDFs da Jornada de Transformação Interior, na identidade nova:
 * capa oliva com moldura dourada, páginas marfim, rodapé com régua dourada.
 * As fontes padrão do jsPDF só têm Latin-1, por isso o texto passa por sanitize().
 */

const OLIVA: RGB = [83, 92, 61];
const AZUL: RGB = [25, 40, 63];
const CAFE: RGB = [74, 56, 48];
const BEGE: RGB = [216, 205, 189];
const MARFIM: RGB = [246, 243, 236];
const DOURADO: RGB = [182, 154, 92];
const TEXTO: RGB = [52, 44, 38];

type RGB = [number, number, number];

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN = 22;
const CONTENT_W = PAGE_W - MARGIN * 2;
const TOP = 30;
const BOTTOM = PAGE_H - 26;

export const JORNADA_NAME = "Jornada de Transformação Interior";
const AUTHOR = "Jordana Cantarelli";
const COVER_PHOTO = "/alma-leve/img/colete-oliva.jpg";

export type PdfPart =
  /** Começa numa página nova, com um rótulo dourado e um título grande. */
  | { kind: "section"; label: string; title?: string; newPage?: boolean }
  | { kind: "title"; text: string }
  | { kind: "markdown"; text: string }
  | { kind: "verse"; text: string; reference?: string | null }
  | { kind: "callout"; label: string; text: string }
  /** Perguntas com linhas para escrever à mão. */
  | { kind: "questions"; items: string[]; lines?: number }
  /** Pergunta e a resposta que a aluna escreveu. */
  | { kind: "answer"; question: string; answer: string }
  | { kind: "note"; text: string };

export type PdfDocument = {
  kicker: string;
  title: string;
  subtitle?: string;
  /** Linha pequena no topo das páginas internas. */
  runningTitle: string;
  parts: PdfPart[];
  fileName: string;
};

/** Troca o que as fontes padrão não desenham (aspas curvas, travessões, emoji). */
export function sanitize(value?: string | null) {
  return (value ?? "")
    .replace(/[“”„]/g, '"')
    .replace(/[‘’‚]/g, "'")
    .replace(/[—–]/g, "-")
    .replace(/…/g, "...")
    .replace(/\u00A0/g, " ")
    .replace(/[•·]/g, "·")
    .replace(/[^\n\r\t\u0020-\u00FF]/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
}

type Block = { kind: "h" | "p" | "li" | "quote"; text: string; marker?: string };

/** Markdown simples em blocos: títulos, parágrafos, listas e citações. */
function markdownBlocks(md: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length) blocks.push({ kind: "p", text: paragraph.join(" ") });
    paragraph = [];
  };
  const inline = (text: string) =>
    text
      .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/(\*\*|__)(.+?)\1/g, "$2")
      .replace(/(\*|_)(.+?)\1/g, "$2")
      .replace(/`([^`]+)`/g, "$1")
      .trim();

  for (const raw of sanitize(md).split("\n")) {
    const line = raw.trim();
    if (!line || /^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      flush();
      continue;
    }
    const heading = line.match(/^#{1,6}\s+(.*)$/);
    const bullet = line.match(/^[-*+]\s+(.*)$/);
    const numbered = line.match(/^(\d+)[.)]\s+(.*)$/);
    const quote = line.match(/^>\s?(.*)$/);
    if (heading) {
      flush();
      blocks.push({ kind: "h", text: inline(heading[1]) });
    } else if (bullet) {
      flush();
      blocks.push({ kind: "li", text: inline(bullet[1]), marker: "·" });
    } else if (numbered) {
      flush();
      blocks.push({ kind: "li", text: inline(numbered[2]), marker: `${numbered[1]}.` });
    } else if (quote) {
      flush();
      const last = blocks[blocks.length - 1];
      if (last?.kind === "quote") last.text += ` ${inline(quote[1])}`;
      else blocks.push({ kind: "quote", text: inline(quote[1]) });
    } else {
      paragraph.push(inline(line));
    }
  }
  flush();
  return blocks.filter((block) => block.text.length > 0);
}

async function loadImage(url: string): Promise<{ data: string; ratio: number } | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    const ratio = await new Promise<number>((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img.naturalHeight / Math.max(1, img.naturalWidth));
      img.onerror = () => resolve(1.5);
      img.src = data;
    });
    return { data, ratio };
  } catch {
    return null;
  }
}

class Writer {
  doc: jsPDF;
  y = TOP;
  /** Aperto do texto (1 = normal). Usado para não deixar poucas linhas sozinhas numa página. */
  k = 1;

  constructor(private runningTitle: string) {
    this.doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  }

  color(rgb: RGB, kind: "text" | "fill" | "draw" = "text") {
    if (kind === "text") this.doc.setTextColor(...rgb);
    if (kind === "fill") this.doc.setFillColor(...rgb);
    if (kind === "draw") this.doc.setDrawColor(...rgb);
  }

  setOpacity(value: number) {
    try {
      const doc = this.doc as unknown as { GState: new (o: { opacity: number }) => unknown; setGState: (g: unknown) => void };
      doc.setGState(new doc.GState({ opacity: value }));
      return true;
    } catch {
      return false;
    }
  }

  async cover(kicker: string, title: string, subtitle?: string) {
    const { doc } = this;
    this.color(OLIVA, "fill");
    doc.rect(0, 0, PAGE_W, PAGE_H, "F");

    const photo = await loadImage(COVER_PHOTO);
    // Sem transparência a foto cobriria a capa: nesse caso ela fica de fora.
    if (photo && this.setOpacity(0.2)) {
      const w = 120;
      const h = w * photo.ratio;
      doc.addImage(photo.data, "JPEG", PAGE_W - w + 18, PAGE_H - h + 10, w, h, undefined, "FAST");
      this.setOpacity(1);
      // Um véu oliva na metade de cima deixa o título sempre legível.
      this.setOpacity(0.55);
      this.color(OLIVA, "fill");
      doc.rect(0, 0, PAGE_W, 120, "F");
      this.setOpacity(1);
    }

    this.color(DOURADO, "draw");
    doc.setLineWidth(0.6);
    doc.rect(12, 12, PAGE_W - 24, PAGE_H - 24);
    doc.setLineWidth(0.2);
    doc.rect(15, 15, PAGE_W - 30, PAGE_H - 30);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    this.color(DOURADO);
    doc.text(sanitize(kicker).toUpperCase(), MARGIN + 6, 62, { charSpace: 1.2 });

    doc.setLineWidth(0.5);
    doc.line(MARGIN + 6, 68, MARGIN + 36, 68);

    doc.setFont("times", "bold");
    doc.setFontSize(32);
    this.color(MARFIM);
    const titleLines = doc.splitTextToSize(sanitize(title), CONTENT_W - 30) as string[];
    let y = 86;
    for (const line of titleLines) {
      doc.text(line, MARGIN + 6, y);
      y += 13;
    }

    if (subtitle) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(12);
      this.color(BEGE);
      const lines = doc.splitTextToSize(sanitize(subtitle), CONTENT_W - 40) as string[];
      y += 2;
      for (const line of lines) {
        doc.text(line, MARGIN + 6, y);
        y += 6.4;
      }
    }

    doc.setFont("times", "italic");
    doc.setFontSize(15);
    this.color(MARFIM);
    doc.text(AUTHOR, MARGIN + 6, PAGE_H - 40);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    this.color(BEGE);
    doc.text(JORNADA_NAME.toUpperCase(), MARGIN + 6, PAGE_H - 33, { charSpace: 0.8 });
  }

  newPage() {
    const { doc } = this;
    // O cabeçalho troca a fonte; o texto que estava sendo escrito volta com a dele.
    const font = doc.getFont();
    const size = doc.getFontSize();
    doc.addPage();
    this.color(MARFIM, "fill");
    doc.rect(0, 0, PAGE_W, PAGE_H, "F");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    this.color(CAFE);
    doc.text(sanitize(this.runningTitle).toUpperCase(), MARGIN, 15, { charSpace: 0.6 });
    this.color(BEGE, "draw");
    doc.setLineWidth(0.2);
    doc.line(MARGIN, 18, PAGE_W - MARGIN, 18);
    doc.setFont(font.fontName, font.fontStyle);
    doc.setFontSize(size);
    this.y = TOP;
  }

  ensure(height: number) {
    if (this.y + height > BOTTOM) this.newPage();
  }

  lines(text: string, font: "times" | "helvetica", style: string, size: number, width = CONTENT_W) {
    this.doc.setFont(font, style);
    this.doc.setFontSize(size * (this.k < 1 ? 0.5 + this.k / 2 : 1));
    return this.doc.splitTextToSize(sanitize(text), width) as string[];
  }

  /** Escreve linhas quebrando a página quando preciso. */
  write(lines: string[], x: number, lineHeight: number, rgb: RGB) {
    const step = lineHeight * this.k;
    for (const line of lines) {
      this.ensure(step);
      this.color(rgb);
      this.doc.text(line, x, this.y);
      this.y += step;
    }
  }

  section(label: string, title?: string, newPage = true) {
    if (newPage) this.newPage();
    else this.ensure(40);
    const { doc } = this;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    this.color(DOURADO);
    doc.text(sanitize(label).toUpperCase(), MARGIN, this.y, { charSpace: 1 });
    this.color(DOURADO, "draw");
    doc.setLineWidth(0.5);
    doc.line(MARGIN, this.y + 3, MARGIN + 22, this.y + 3);
    this.y += 13;
    if (title) {
      const lines = this.lines(title, "times", "bold", 22);
      this.write(lines, MARGIN, 9.5, OLIVA);
      this.y += 4;
    }
  }

  title(text: string) {
    const lines = this.lines(text, "times", "bold", 15);
    this.ensure(lines.length * 7 + 10);
    this.y += 3;
    this.write(lines, MARGIN, 7, AZUL);
    this.y += 2;
  }

  markdown(md: string) {
    for (const block of markdownBlocks(md)) {
      if (block.kind === "h") {
        const lines = this.lines(block.text, "times", "bold", 13.5);
        this.ensure(lines.length * 6.5 + 8);
        this.y += 2;
        this.write(lines, MARGIN, 6.5, OLIVA);
        this.y += 1.5;
      } else if (block.kind === "li") {
        const lines = this.lines(block.text, "helvetica", "normal", 10.5, CONTENT_W - 8);
        this.ensure(5.6);
        this.doc.setFont("helvetica", "bold");
        this.color(DOURADO);
        this.doc.text(block.marker ?? "·", MARGIN + 1, this.y);
        this.doc.setFont("helvetica", "normal");
        this.write(lines, MARGIN + 8, 5.6, TEXTO);
        this.y += 1.4;
      } else if (block.kind === "quote") {
        this.verse(block.text);
      } else {
        const lines = this.lines(block.text, "helvetica", "normal", 10.5);
        this.write(lines, MARGIN, 5.6, TEXTO);
        this.y += 3;
      }
    }
  }

  verse(text: string, reference?: string | null) {
    const lines = this.lines(text, "times", "italic", 12.5, CONTENT_W - 14);
    const height = lines.length * 6.2 + (reference ? 8 : 2) + 8;
    this.ensure(Math.min(height, 60));
    const page = this.doc.getNumberOfPages();
    const start = this.y;
    this.y += 4;
    this.write(lines, MARGIN + 9, 6.2, CAFE);
    if (reference) {
      this.doc.setFont("helvetica", "bold");
      this.doc.setFontSize(8.5);
      this.write([sanitize(reference).toUpperCase()], MARGIN + 9, 6, DOURADO);
    }
    // Filete dourado ao lado do versículo, na mesma página em que ele terminou.
    this.color(DOURADO, "draw");
    this.doc.setLineWidth(0.8);
    const top = this.doc.getNumberOfPages() === page ? start : TOP - 4;
    this.doc.line(MARGIN + 2, top, MARGIN + 2, this.y - 2);
    this.y += 4;
  }

  callout(label: string, text: string) {
    const body = this.lines(text, "times", "italic", 12, CONTENT_W - 16);
    const height = body.length * 6 + 18;
    if (height < BOTTOM - TOP) this.ensure(height);
    const start = this.y;
    this.color(BEGE, "fill");
    this.setOpacity(0.45);
    this.doc.roundedRect(MARGIN, start, CONTENT_W, Math.min(height, BOTTOM - start), 3, 3, "F");
    this.setOpacity(1);
    this.y += 8;
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(8.5);
    this.write([sanitize(label).toUpperCase()], MARGIN + 8, 6, OLIVA);
    this.doc.setFont("times", "italic");
    this.doc.setFontSize(12);
    this.write(body, MARGIN + 8, 6, AZUL);
    this.y += 6;
  }

  questions(items: string[], wanted = 5) {
    // Se todas as perguntas cabem nesta página com algumas linhas a menos, elas ficam juntas
    // (sem uma pergunta sozinha na página seguinte). Sobra espaço para a nota que vem depois.
    const texts = items.map((question, i) => this.lines(`${i + 1}. ${question}`, "times", "bold", 12.5));
    const need = (n: number) => texts.reduce((sum, l) => sum + l.length * 6.2 * this.k + 2 + n * 8 + 9, 0);
    const room = BOTTOM - this.y - 12;
    let linesPerQuestion = wanted;
    while (linesPerQuestion > 4 && need(linesPerQuestion) > room) linesPerQuestion--;
    if (need(linesPerQuestion) > room) linesPerQuestion = wanted;
    items.forEach((question, i) => {
      const lines = this.lines(`${i + 1}. ${question}`, "times", "bold", 12.5);
      this.ensure(lines.length * 6.2 + linesPerQuestion * 8 + 6);
      this.write(lines, MARGIN, 6.2, OLIVA);
      this.y += 2;
      this.color(BEGE, "draw");
      this.doc.setLineWidth(0.3);
      for (let n = 0; n < linesPerQuestion; n++) {
        this.y += 8;
        this.doc.line(MARGIN, this.y, PAGE_W - MARGIN, this.y);
      }
      this.y += 9;
    });
  }

  answer(question: string, answer: string) {
    const q = this.lines(question, "times", "bold", 12.5);
    this.ensure(q.length * 6.2 + 12);
    this.write(q, MARGIN, 6.2, OLIVA);
    this.y += 1;
    const text = answer.trim() ? answer : "Ainda não respondida.";
    for (const paragraph of sanitize(text).split(/\n+/)) {
      const lines = this.lines(paragraph, "helvetica", answer.trim() ? "normal" : "italic", 10.5);
      this.write(lines, MARGIN, 5.6, answer.trim() ? TEXTO : CAFE);
      this.y += 1.5;
    }
    this.y += 4;
  }

  note(text: string) {
    const lines = this.lines(text, "helvetica", "italic", 9.5);
    this.write(lines, MARGIN, 5, CAFE);
    this.y += 3;
  }

  footers() {
    const { doc } = this;
    const total = doc.getNumberOfPages();
    for (let page = 2; page <= total; page++) {
      doc.setPage(page);
      this.color(DOURADO, "draw");
      doc.setLineWidth(0.4);
      doc.line(MARGIN, PAGE_H - 16, PAGE_W - MARGIN, PAGE_H - 16);
      doc.setFont("times", "italic");
      doc.setFontSize(9.5);
      this.color(OLIVA);
      doc.text(AUTHOR, MARGIN, PAGE_H - 10.5);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      this.color(CAFE);
      doc.text(`${page - 1}`, PAGE_W - MARGIN, PAGE_H - 10.5, { align: "right" });
    }
  }
}

/** Menos que isto de texto na última página de uma seção conta como página quase vazia. */
const SHORT_TAIL = 70;

function renderPart(writer: Writer, part: PdfPart) {
  switch (part.kind) {
    case "section":
      writer.section(part.label, part.title, part.newPage ?? true);
      break;
    case "title":
      writer.title(part.text);
      break;
    case "markdown":
      writer.markdown(part.text);
      break;
    case "verse":
      writer.verse(part.text, part.reference);
      break;
    case "callout":
      writer.callout(part.label, part.text);
      break;
    case "questions":
      writer.questions(part.items, part.lines);
      break;
    case "answer":
      writer.answer(part.question, part.answer);
      break;
    case "note":
      writer.note(part.text);
      break;
  }
}

/** Partes agrupadas por seção: cada grupo começa numa página nova. */
function groupBySection(parts: PdfPart[]) {
  const groups: PdfPart[][] = [];
  for (const part of parts) {
    const startsPage = part.kind === "section" && (part.newPage ?? true);
    if (startsPage || groups.length === 0) groups.push([]);
    groups[groups.length - 1].push(part);
  }
  return groups;
}

export async function buildJornadaPdf(input: PdfDocument) {
  const writer = new Writer(input.runningTitle);
  await writer.cover(input.kicker, input.title, input.subtitle);
  for (const group of groupBySection(input.parts)) {
    const startsPage = group[0].kind === "section" && (group[0].newPage ?? true);
    const before = writer.doc.getNumberOfPages();
    const render = () => {
      if (!startsPage) writer.newPage();
      group.forEach((part) => renderPart(writer, part));
    };
    render();
    // Poucas linhas sobrando sozinhas na última página: apertar um pouco o texto da seção
    // para que elas caibam na página anterior.
    for (const k of [0.94, 0.88, 0.82]) {
      const pages = writer.doc.getNumberOfPages() - before;
      const tail = writer.y - TOP;
      if (pages < 2 || tail > SHORT_TAIL) break;
      for (let page = writer.doc.getNumberOfPages(); page > before; page--) writer.doc.deletePage(page);
      writer.doc.setPage(before);
      writer.k = k;
      render();
      writer.k = 1;
    }
  }
  writer.footers();
  writer.doc.save(input.fileName);
}

export function pdfFileName(title: string) {
  const slug = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${slug || "jornada"}.pdf`;
}
