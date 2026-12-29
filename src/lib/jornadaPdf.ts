import jsPDF from "jspdf";

/**
 * PDFs da Jornada de Transformação Interior, no padrão premium dos PDFs da Jordana:
 * capa oliva com a foto fundida, páginas marfim com filete oliva e dourado na lateral,
 * régua dourada no topo e no rodapé, Fraunces nos títulos e Manrope no texto.
 *
 * As fontes e a capa ficam em /pdf-kit. Se não carregarem, o PDF sai com as fontes
 * padrão do jsPDF (só Latin-1), e o texto passa por sanitize().
 */

type RGB = [number, number, number];

const OLIVA: RGB = [83, 92, 61];
const CAFE: RGB = [74, 56, 48];
const BEGE: RGB = [216, 205, 189];
const MARFIM: RGB = [246, 243, 236];
const DOURADO: RGB = [182, 154, 92];
const TEXTO: RGB = [52, 44, 38];
const CREME: RGB = [233, 225, 207];

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN = 24;
const CONTENT_W = PAGE_W - MARGIN * 2;
const RULE_TOP = 26.5;
const RULE_BOTTOM = 272.5;
const TOP = 38;
const BOTTOM = 263;

export const JORNADA_NAME = "Jornada de Transformação Interior";
const AUTHOR = "Jordana Cantarelli";
const KIT = "/pdf-kit";

const FONT_FILES: [file: string, family: string, style: string][] = [
  ["Fraunces-400-normal.ttf", "fraunces", "normal"],
  ["Fraunces-400-italic.ttf", "fraunces", "italic"],
  ["Fraunces-500-normal.ttf", "fraunces", "bold"],
  ["Fraunces-500-italic.ttf", "fraunces", "bolditalic"],
  ["Manrope-400-normal.ttf", "manrope", "normal"],
  ["Manrope-700-normal.ttf", "manrope", "bold"],
];

export type PdfPart =
  /** Começa numa página nova, com um rótulo dourado e um título grande. */
  | { kind: "section"; label: string; title?: string; newPage?: boolean }
  | { kind: "title"; text: string }
  | { kind: "markdown"; text: string }
  | { kind: "verse"; text: string; reference?: string | null }
  | { kind: "callout"; label: string; text: string }
  /** Perguntas com linhas para escrever à mão. Com fill, as linhas ocupam o resto da página. */
  | { kind: "questions"; items: string[]; lines?: number; fill?: boolean }
  /** Pergunta e a resposta que a aluna escreveu. */
  | { kind: "answer"; question: string; answer: string }
  | { kind: "note"; text: string };

export type PdfDocument = {
  kicker: string;
  title: string;
  subtitle?: string;
  /** Linha pequena no topo das páginas internas. */
  runningTitle: string;
  /** Nome curto no rodapé, ao lado do nome da Jordana. */
  footerTitle?: string;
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

/** Com as fontes da marca: mantém acentos, aspas curvas, travessões e reticências; tira emoji. */
export function cleanText(value?: string | null) {
  return (value ?? "")
    .replace(/\u00A0/g, " ")
    .replace(/[\u2010\u2011\u2012]/g, "-")
    .replace(/\u2032/g, "'")
    .replace(/\u2033/g, '"')
    .replace(/•/g, "·")
    // Aspas retas viram curvas: abre depois de espaço, começo de linha ou parêntese; fecha no resto.
    .replace(/(^|[\s(\[{—–])"/gm, "$1“")
    .replace(/"/g, "”")
    .replace(/(^|[\s(\[{—–])'/gm, "$1‘")
    .replace(/'/g, "’")
    .replace(/[^\n\r\t\u0020-\u017F\u2013\u2014\u2018\u2019\u201A\u201C\u201D\u201E\u2026\u20AC]/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
}

type Block = { kind: "h" | "p" | "li" | "quote"; text: string; marker?: string };

/** Markdown simples em blocos: títulos, parágrafos, listas e citações. */
function markdownBlocks(md: string, clean: (s: string) => string): Block[] {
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

  for (const raw of clean(md).split("\n")) {
    const line = raw.trim();
    if (!line || /^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      flush();
      continue;
    }
    const heading = line.match(/^#{1,6}\s+(.*)$/);
    const bullet = line.match(/^[-*+·]\s+(.*)$/);
    const numbered = line.match(/^(\d+)[.)]\s+(.*)$/);
    const quote = line.match(/^>\s?(.*)$/);
    if (heading) {
      flush();
      blocks.push({ kind: "h", text: inline(heading[1]) });
    } else if (bullet) {
      flush();
      blocks.push({ kind: "li", text: inline(bullet[1]) });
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

/** Compara títulos sem acento, pontuação nem caixa. */
function sameTitle(a: string, b: string) {
  const norm = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  return norm(a).length > 0 && norm(a) === norm(b);
}

function toBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

/**
 * Busca um arquivo do kit e confere a assinatura: o site devolve a página inicial
 * (HTML) quando um arquivo não existe, e isso não pode virar fonte nem imagem.
 */
async function fetchKit(path: string, signatures: number[][]): Promise<string | null> {
  try {
    const response = await fetch(`${KIT}/${path}`);
    if (!response.ok) return null;
    const buffer = await response.arrayBuffer();
    const head = new Uint8Array(buffer.slice(0, 4));
    if (!signatures.some((sig) => sig.every((byte, i) => head[i] === byte))) return null;
    return toBase64(buffer);
  } catch {
    return null;
  }
}

const TTF_SIG = [
  [0x00, 0x01, 0x00, 0x00],
  [0x74, 0x72, 0x75, 0x65],
];
const JPG_SIG = [[0xff, 0xd8, 0xff]];

type Kit = { fonts: string[] | null; cover: string | null };
let kitCache: Promise<Kit> | null = null;

function loadKit() {
  if (!kitCache) {
    const loading: Promise<Kit> = (async () => {
      const [fonts, cover] = await Promise.all([
        Promise.all(FONT_FILES.map(([file]) => fetchKit(`fonts/${file}`, TTF_SIG))),
        fetchKit("capa.jpg", JPG_SIG),
      ]);
      const ok = fonts.every((font) => Boolean(font));
      return { fonts: ok ? (fonts as string[]) : null, cover };
    })();
    kitCache = loading;
    // Uma falha de rede não fica guardada para a próxima tentativa.
    loading.then((kit) => {
      if ((!kit.fonts || !kit.cover) && kitCache === loading) kitCache = null;
    });
  }
  return kitCache;
}

/** Põe Fraunces e Manrope no documento. Devolve false se as fontes não carregaram. */
function addFonts(doc: jsPDF, kit: Kit) {
  if (!kit.fonts) return false;
  try {
    FONT_FILES.forEach(([file, family, style], i) => {
      doc.addFileToVFS(file, kit.fonts![i]);
      doc.addFont(file, family, style);
    });
    return true;
  } catch {
    return false;
  }
}

type Face = "serif" | "sans";
type Style = "normal" | "italic" | "bold" | "bolditalic";

class Writer {
  doc: jsPDF;
  y = TOP;
  /** Aperto do espaço entre linhas e blocos (1 = normal). O tamanho da letra não muda. */
  k = 1;
  /** Fim da área de texto. Sobe um pouco quando é preciso levar texto para a última página. */
  limit = BOTTOM;
  brand = false;
  private lastSectionTitle = "";

  constructor(private runningTitle: string, private footerTitle: string) {
    this.doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  }

  async setup() {
    const kit = await loadKit();
    this.brand = addFonts(this.doc, kit);
    return kit.cover;
  }

  clean(text?: string | null) {
    return this.brand ? cleanText(text) : sanitize(text);
  }

  font(face: Face, style: Style, size: number) {
    if (this.brand) {
      const family = face === "serif" ? "fraunces" : "manrope";
      const s = face === "sans" ? (style.startsWith("bold") ? "bold" : "normal") : style;
      this.doc.setFont(family, s);
    } else {
      this.doc.setFont(face === "serif" ? "times" : "helvetica", style);
    }
    this.doc.setFontSize(size);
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

  /** Rótulo em caixa alta com espaço entre as letras. */
  label(text: string, x: number, y: number, size: number, rgb: RGB, opts: { align?: "left" | "right"; space?: number } = {}) {
    this.font("sans", "bold", size);
    this.color(rgb);
    const value = this.clean(text).toUpperCase();
    const space = opts.space ?? 1;
    // O jsPDF não conta o espaço entre letras ao alinhar à direita: a largura é medida aqui.
    const width = this.doc.getTextWidth(value) + space * Math.max(0, value.length - 1);
    this.doc.text(value, opts.align === "right" ? x - width : x, y, { charSpace: space });
  }

  cover(coverImage: string | null, kicker: string, title: string, subtitle?: string) {
    const { doc } = this;
    if (coverImage) {
      doc.addImage(coverImage, "JPEG", 0, 0, PAGE_W, PAGE_H, "jornada-capa", "FAST");
    } else {
      this.color(OLIVA, "fill");
      doc.rect(0, 0, PAGE_W, PAGE_H, "F");
    }

    this.label(kicker, MARGIN, 24, 7, DOURADO, { space: 1.4 });

    // Título na metade de baixo, sobre a parte lisa do oliva, à esquerda da foto.
    this.font("serif", "normal", 36);
    const titleLines = doc.splitTextToSize(this.clean(title), 104) as string[];
    this.font("serif", "italic", 12.5);
    const subLines = subtitle ? (doc.splitTextToSize(this.clean(subtitle), 92) as string[]) : [];
    const blockH = titleLines.length * 14 + (subLines.length ? 4 + subLines.length * 6.2 : 0);
    let y = Math.min(206, 240 - blockH);

    this.color(DOURADO, "draw");
    doc.setLineWidth(0.5);
    doc.line(MARGIN, y - 17, MARGIN + 26, y - 17);

    this.font("serif", "normal", 36);
    this.color(MARFIM);
    for (const line of titleLines) {
      doc.text(line, MARGIN, y);
      y += 14;
    }
    if (subLines.length) {
      y -= 2;
      this.font("serif", "italic", 12.5);
      this.color(CREME);
      for (const line of subLines) {
        doc.text(line, MARGIN, y);
        y += 6.2;
      }
    }

    this.color(DOURADO, "draw");
    doc.setLineWidth(0.3);
    doc.line(MARGIN, 262, PAGE_W - MARGIN, 262);
    this.label("Jornada de", MARGIN, 270, 6, DOURADO, { space: 1.2 });
    this.font("serif", "italic", 13);
    this.color(MARFIM);
    doc.text(this.clean("Transformação Interior"), MARGIN, 277);
    this.label(AUTHOR, PAGE_W - MARGIN, 277, 6.5, CREME, { align: "right", space: 1.4 });
  }

  newPage() {
    const { doc } = this;
    // O cabeçalho troca a fonte; o texto que estava sendo escrito volta com a dele.
    const font = doc.getFont();
    const size = doc.getFontSize();
    doc.addPage();
    this.color(MARFIM, "fill");
    doc.rect(0, 0, PAGE_W, PAGE_H, "F");
    // Filete oliva e dourado na lateral, como nos PDFs da Jordana.
    this.color(OLIVA, "fill");
    doc.rect(0, 0, 3.2, PAGE_H, "F");
    this.color(DOURADO, "fill");
    doc.rect(3.2, 0, 0.8, PAGE_H, "F");
    this.color(DOURADO, "draw");
    doc.setLineWidth(0.25);
    doc.line(MARGIN, RULE_TOP, PAGE_W - MARGIN, RULE_TOP);
    doc.line(MARGIN, RULE_BOTTOM, PAGE_W - MARGIN, RULE_BOTTOM);
    this.label(this.runningTitle, MARGIN, RULE_TOP - 5, 6, CAFE, { space: 1.1 });
    doc.setFont(font.fontName, font.fontStyle);
    doc.setFontSize(size);
    this.y = TOP;
  }

  ensure(height: number) {
    if (this.y + height > this.limit) this.newPage();
  }

  lines(text: string, face: Face, style: Style, size: number, width = CONTENT_W) {
    this.font(face, style, size);
    return this.doc.splitTextToSize(this.clean(text), width) as string[];
  }

  /** Espaço entre blocos. Quando é preciso apertar, ele encolhe mais que as linhas. */
  gap(mm: number) {
    this.y += mm * (this.k < 1 ? Math.max(0.4, 1 - (1 - this.k) * 6) : 1);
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
    else {
      this.ensure(48);
      this.gap(6);
    }
    const { doc } = this;
    this.label(label, MARGIN, this.y, 7, DOURADO, { space: 1.4 });
    this.color(DOURADO, "draw");
    doc.setLineWidth(0.5);
    doc.line(MARGIN, this.y + 3.2, MARGIN + 22, this.y + 3.2);
    this.y += 14;
    this.lastSectionTitle = title ?? "";
    if (title) {
      const lines = this.lines(title, "serif", "normal", 24);
      this.write(lines, MARGIN, 10, OLIVA);
      this.gap(4);
    }
  }

  /** keep: espaço para o que vem logo depois, para o título não ficar sozinho no pé da página. */
  title(text: string, keep = 18) {
    const lines = this.lines(text, "serif", "bold", 15.5);
    this.ensure(lines.length * 7 + keep);
    this.gap(4);
    this.font("serif", "bold", 15.5);
    this.write(lines, MARGIN, 7, CAFE);
    this.gap(2.5);
  }

  /** keepWith: altura do que vem logo depois (a caixa da confissão), que leva junto as últimas linhas do texto. */
  markdown(md: string, keepWith = 0) {
    const blocks = markdownBlocks(md, (s) => this.clean(s));
    // O título da seção já está no alto da página: o mesmo título logo em seguida sai.
    if (blocks[0]?.kind === "h" && sameTitle(blocks[0].text, this.lastSectionTitle)) blocks.shift();
    // As três últimas linhas de texto antes da caixa (mesmo divididas em dois parágrafos) descem junto com ela.
    const keepTail = new Map<number, { lines: number; after: number }>();
    if (keepWith > 0) {
      let left = 3;
      let after = keepWith;
      for (let i = blocks.length - 1; i >= 0 && left > 0; i--) {
        const block = blocks[i];
        if (block.kind !== "p") break;
        const count = this.lines(block.text, "sans", "normal", 10).length;
        const take = Math.min(left, count);
        keepTail.set(i, { lines: take, after });
        after += count * 5.6 * this.k + 3;
        left -= take;
      }
    }
    blocks.forEach((block, index) => {
      if (block.kind === "h") {
        const lines = this.lines(block.text, "serif", "bold", 13.5);
        this.ensure(lines.length * 6.5 + 22);
        this.gap(3);
        this.font("serif", "bold", 13.5);
        this.write(lines, MARGIN, 6.5, OLIVA);
        this.gap(2);
      } else if (block.kind === "li") {
        const lines = this.lines(block.text, "sans", "normal", 10, CONTENT_W - 7);
        this.ensure(5.6);
        if (block.marker) {
          this.font("sans", "bold", 9.5);
          this.color(DOURADO);
          this.doc.text(block.marker, MARGIN + 0.5, this.y);
        } else {
          // Marcador dourado bem visível.
          this.color(DOURADO, "fill");
          this.doc.circle(MARGIN + 2, this.y - 1.3, 0.95, "F");
        }
        this.font("sans", "normal", 10);
        this.write(lines, MARGIN + 7, 5.6, TEXTO);
        this.gap(1.5);
      } else if (block.kind === "quote") {
        this.verse(block.text);
      } else {
        const lines = this.lines(block.text, "sans", "normal", 10);
        const keep = keepTail.get(index);
        if (keep) {
          // Estas linhas descem junto com a caixa, para ela não abrir a página sozinha.
          const tail = keep.lines;
          this.write(lines.slice(0, lines.length - tail), MARGIN, 5.6, TEXTO);
          const need = tail * 5.6 * this.k + 3 + keep.after;
          if (need < BOTTOM - TOP) this.ensure(need);
          this.write(lines.slice(lines.length - tail), MARGIN, 5.6, TEXTO);
        } else {
          this.write(lines, MARGIN, 5.6, TEXTO);
        }
        this.gap(3);
      }
    });
  }

  verse(text: string, reference?: string | null) {
    const lines = this.lines(text, "serif", "italic", 12.5, CONTENT_W - 12);
    const height = lines.length * 6.4 + (reference ? 8 : 2) + 8;
    this.ensure(Math.min(height, 60));
    const page = this.doc.getNumberOfPages();
    this.gap(1);
    const start = this.y;
    this.y += 4;
    this.font("serif", "italic", 12.5);
    this.write(lines, MARGIN + 8, 6.4, CAFE);
    if (reference) {
      this.y += 0.5;
      this.font("sans", "bold", 7);
      this.write([this.clean(reference).toUpperCase()], MARGIN + 8, 6, DOURADO);
    }
    // Filete dourado ao lado do versículo, na mesma página em que ele terminou.
    this.color(DOURADO, "draw");
    this.doc.setLineWidth(0.8);
    const top = this.doc.getNumberOfPages() === page ? start : TOP - 4;
    this.doc.line(MARGIN + 1.5, top, MARGIN + 1.5, this.y - 2.5);
    this.gap(5);
  }

  /** Altura da caixa da confissão, com o respiro de antes. */
  calloutHeight(text: string) {
    return this.lines(text, "serif", "italic", 12, CONTENT_W - 16).length * 6.2 + 20 + CALLOUT_GAP;
  }

  callout(label: string, text: string) {
    const body = this.lines(text, "serif", "italic", 12, CONTENT_W - 16);
    const height = body.length * 6.2 + 20;
    if (height + CALLOUT_GAP < BOTTOM - TOP) this.ensure(height + CALLOUT_GAP);
    this.gap(CALLOUT_GAP);
    const page = this.doc.getNumberOfPages();
    const start = this.y;
    this.color(BEGE, "fill");
    this.setOpacity(0.45);
    this.doc.roundedRect(MARGIN, start, CONTENT_W, Math.min(height, this.limit - start), 3, 3, "F");
    this.setOpacity(1);
    this.y += 9;
    this.font("sans", "bold", 7);
    this.write([this.clean(label).toUpperCase()], MARGIN + 8, 6.5, OLIVA);
    this.font("serif", "italic", 12);
    this.write(body, MARGIN + 8, 6.2, CAFE);
    // Depois da caixa, o mesmo respiro que há antes dela (o título seguinte já soma o dele).
    if (this.doc.getNumberOfPages() === page) this.y = Math.max(this.y, start + height);
    this.gap(CALLOUT_GAP + 3);
  }

  questions(items: string[], wanted = 5, fill = false, reserve = 0) {
    const LINE = 8.5;
    const texts = items.map((question, i) => this.lines(`${i + 1}. ${question}`, "serif", "bold", 12.5));
    const need = (n: number) => texts.reduce((sum, l) => sum + l.length * 6.4 * this.k + 3 + n * LINE + 10, 0);
    const room = this.limit - this.y - reserve;
    let perQuestion = wanted;
    // Se todas as perguntas cabem nesta página com algumas linhas a menos, elas ficam juntas.
    while (perQuestion > 4 && need(perQuestion) > room) perQuestion--;
    if (need(perQuestion) > room) perQuestion = wanted;
    else if (fill) {
      // Com fill, as linhas ocupam o resto da página: uma carta tem espaço de carta.
      const extra = Math.floor((room - need(perQuestion)) / LINE / items.length);
      perQuestion += Math.max(0, extra);
    }
    texts.forEach((lines) => {
      this.ensure(lines.length * 6.4 + Math.min(perQuestion, 6) * LINE + 6);
      this.font("serif", "bold", 12.5);
      this.write(lines, MARGIN, 6.4, OLIVA);
      this.y += 3;
      this.color(BEGE, "draw");
      this.doc.setLineWidth(0.3);
      for (let n = 0; n < perQuestion; n++) {
        if (this.y + LINE > this.limit) this.newPage();
        this.y += LINE;
        this.color(BEGE, "draw");
        this.doc.setLineWidth(0.3);
        this.doc.line(MARGIN, this.y, PAGE_W - MARGIN, this.y);
      }
      this.y += 10;
    });
  }

  answer(question: string, answer: string) {
    const q = this.lines(question, "serif", "bold", 12.5);
    this.ensure(q.length * 6.4 + 14);
    this.font("serif", "bold", 12.5);
    this.write(q, MARGIN, 6.4, OLIVA);
    this.y += 1.5;
    const filled = Boolean(answer.trim());
    const text = filled ? answer : "Ainda não respondida.";
    for (const paragraph of this.clean(text).split(/\n+/)) {
      const lines = filled ? this.lines(paragraph, "sans", "normal", 10) : this.lines(paragraph, "serif", "italic", 10.5);
      this.write(lines, MARGIN, 5.6, filled ? TEXTO : CAFE);
      this.y += 1.5;
    }
    this.gap(5);
  }

  note(text: string) {
    const lines = this.lines(text, "serif", "italic", 10);
    this.ensure(lines.length * 5.2 + 2);
    this.write(lines, MARGIN, 5.2, CAFE);
    this.gap(3);
  }

  footers() {
    const { doc } = this;
    const total = doc.getNumberOfPages();
    for (let page = 2; page <= total; page++) {
      doc.setPage(page);
      this.font("serif", "italic", 9);
      this.color(OLIVA);
      doc.text(this.clean(`${this.footerTitle} · ${AUTHOR}`), MARGIN, RULE_BOTTOM + 8);
      this.font("serif", "normal", 12);
      doc.text(String(page - 1).padStart(2, "0"), PAGE_W - MARGIN, RULE_BOTTOM + 8.5, { align: "right" });
    }
  }
}

/** Respiro antes e depois da caixa da confissão. */
const CALLOUT_GAP = 4;

/** Menos que isto de texto na última página de uma seção conta como página quase vazia. */
const SHORT_TAIL = 95;

function renderPart(writer: Writer, part: PdfPart, next?: PdfPart) {
  switch (part.kind) {
    case "section":
      writer.section(part.label, part.title, part.newPage ?? true);
      break;
    case "title":
      // Um título leva junto o começo do que vem depois (outro título, o versículo ou o texto).
      writer.title(part.text, next?.kind === "title" ? 62 : next?.kind === "verse" ? 44 : 30);
      break;
    case "markdown":
      writer.markdown(part.text, next?.kind === "callout" ? writer.calloutHeight(next.text) : 0);
      break;
    case "verse":
      writer.verse(part.text, part.reference);
      break;
    case "callout":
      writer.callout(part.label, part.text);
      break;
    case "questions":
      // Guarda lugar para a nota que vem logo depois, na mesma página.
      writer.questions(part.items, part.lines, part.fill, next?.kind === "note" ? 16 : 0);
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

/** Monta o PDF. No navegador, baixa o arquivo; com save: false, só devolve o documento. */
export async function buildJornadaPdf(input: PdfDocument, options: { save?: boolean } = {}) {
  const writer = new Writer(input.runningTitle, input.footerTitle ?? input.title);
  const cover = await writer.setup();
  writer.cover(cover, input.kicker, input.title, input.subtitle);
  for (const group of groupBySection(input.parts)) {
    const startsPage = group[0].kind === "section" && (group[0].newPage ?? true);
    const before = writer.doc.getNumberOfPages();
    const render = () => {
      if (!startsPage) writer.newPage();
      group.forEach((part, i) => renderPart(writer, part, group[i + 1]));
    };
    const redo = () => {
      for (let page = writer.doc.getNumberOfPages(); page > before; page--) writer.doc.deletePage(page);
      writer.doc.setPage(before);
      render();
    };
    const pages = () => writer.doc.getNumberOfPages() - before;
    const tail = () => writer.y - TOP;
    render();
    const hasQuestions = group.some((part) => part.kind === "questions");
    if (hasQuestions || pages() < 2 || tail() > SHORT_TAIL) continue;

    // Poucas linhas sozinhas na última página. Primeiro: um pouco menos de espaço entre
    // blocos e linhas, sem mudar o tamanho da letra, para elas voltarem à página anterior.
    const firstPages = pages();
    let pulled = false;
    for (const k of [0.97, 0.94]) {
      writer.k = k;
      redo();
      if (pages() < firstPages) {
        pulled = true;
        break;
      }
    }
    writer.k = 1;
    if (pulled) continue;

    // Se não coube: as páginas anteriores terminam um pouco mais cedo e a última fica mais cheia.
    redo();
    const missing = SHORT_TAIL - tail();
    let done = false;
    for (let lift = missing / Math.max(1, firstPages - 1) + 4; lift < 90 && !done; lift += 8) {
      writer.limit = BOTTOM - lift;
      redo();
      if (pages() > firstPages) {
        writer.limit = BOTTOM;
        redo();
        done = true;
      } else if (tail() >= SHORT_TAIL - 8) {
        done = true;
      }
    }
    writer.limit = BOTTOM;
    if (!done) redo();
  }
  writer.footers();
  if (options.save !== false) writer.doc.save(input.fileName);
  return writer.doc;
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

export type CertificadoInput = {
  name: string;
  /** Data já escrita por extenso, como "29 de dezembro de 2026". */
  date: string;
  fileName?: string;
};

/**
 * Certificado de conclusão, em paisagem, na identidade da Jornada: marfim, oliva e dourado,
 * com Fraunces e Manrope. Sem as fontes, sai com as padrão do jsPDF.
 */
export async function buildCertificadoPdf(input: CertificadoInput, options: { save?: boolean } = {}) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const brand = addFonts(doc, await loadKit());
  const clean = (text: string) => (brand ? cleanText(text) : sanitize(text));
  const font = (face: Face, style: Style, size: number) => {
    if (brand) {
      const family = face === "serif" ? "fraunces" : "manrope";
      doc.setFont(family, face === "sans" ? (style.startsWith("bold") ? "bold" : "normal") : style);
    } else {
      doc.setFont(face === "serif" ? "times" : "helvetica", style);
    }
    doc.setFontSize(size);
  };
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  const cx = w / 2;
  const AZUL: RGB = [25, 40, 63];

  doc.setFillColor(...MARFIM);
  doc.rect(0, 0, w, h, "F");
  doc.setFillColor(...OLIVA);
  doc.rect(0, 0, w, 7, "F");
  doc.rect(0, h - 7, w, 7, "F");
  doc.setFillColor(...DOURADO);
  doc.rect(0, 7, w, 0.8, "F");
  doc.rect(0, h - 7.8, w, 0.8, "F");

  doc.setDrawColor(...DOURADO);
  doc.setLineWidth(0.8);
  doc.rect(14, 16, w - 28, h - 32);
  doc.setLineWidth(0.25);
  doc.rect(17.5, 19.5, w - 35, h - 39);

  // Losango dourado no topo.
  doc.setFillColor(...DOURADO);
  doc.lines([[3, 3], [-3, 3], [-3, -3], [3, -3]], cx, 33, [1, 1], "F", true);

  font("sans", "bold", 8.5);
  doc.setTextColor(...DOURADO);
  // O jsPDF não conta o espaço entre letras ao centralizar: a largura é medida aqui.
  const kicker = clean(JORNADA_NAME.toUpperCase());
  const kickerW = doc.getTextWidth(kicker) + 1.6 * (kicker.length - 1);
  doc.text(kicker, cx - kickerW / 2, 49, { charSpace: 1.6 });

  font("serif", "normal", 36);
  doc.setTextColor(...OLIVA);
  doc.text(clean("Certificado de Conclusão"), cx, 67, { align: "center" });

  doc.setDrawColor(...DOURADO);
  doc.setLineWidth(0.5);
  doc.line(cx - 32, 74, cx + 32, 74);

  font("sans", "normal", 12);
  doc.setTextColor(...CAFE);
  doc.text(clean("Certificamos que"), cx, 89, { align: "center" });

  const name = clean(input.name.trim() || "Aluna");
  let size = 30;
  font("serif", "italic", size);
  // Nome muito longo diminui até caber dentro da moldura.
  while (doc.getTextWidth(name) > w - 64 && size > 16) {
    size -= 1;
    font("serif", "italic", size);
  }
  doc.setTextColor(...AZUL);
  doc.text(name, cx, 105, { align: "center" });

  font("sans", "normal", 12);
  doc.setTextColor(...CAFE);
  doc.text(clean("concluiu com dedicação a"), cx, 119, { align: "center" });

  font("serif", "bold", 23);
  doc.setTextColor(...OLIVA);
  doc.text(clean(JORNADA_NAME), cx, 133, { align: "center" });

  font("sans", "normal", 10.5);
  doc.setTextColor(...CAFE);
  doc.text(clean(`Concluído em ${input.date}`), cx, 145, { align: "center" });

  // Assinatura
  doc.setDrawColor(...DOURADO);
  doc.setLineWidth(0.4);
  doc.line(cx - 38, h - 44, cx + 38, h - 44);
  font("serif", "italic", 16);
  doc.setTextColor(...OLIVA);
  doc.text(AUTHOR, cx, h - 37, { align: "center" });

  if (options.save !== false) doc.save(input.fileName ?? "certificado-jornada-de-transformacao-interior.pdf");
  return doc;
}
