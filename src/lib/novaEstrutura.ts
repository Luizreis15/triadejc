/**
 * Estrutura nova da área de membros (plano de mudanças da Jordana).
 * Tudo aqui age só na tela: o banco não muda, e o progresso antigo continua guardado.
 */

/** Módulos que saíram da plataforma. O progresso de quem já começou fica no banco. */
export const RETIRED_MODULE_SLUGS = new Set(["caminhar-consciencia"]);

export function isRetiredModule(slug?: string | null) {
  return !!slug && RETIRED_MODULE_SLUGS.has(slug);
}

/** Leituras que saem da tela. */
const HIDDEN_CARD_TITLES = new Set([
  // Respira, Alma passa a abrir só com "Boas-vindas — Mulher amada".
  "Sobre a autora e o que você vai encontrar",
]);

// "Selá" termina em letra acentuada: \b sozinho não pega "Selá " (o á não é letra para o \b).
const SELAH = /(^|[^\p{L}])sel[áa](?![\p{L}])/iu;

/** "Momento Selá" e "Selá semanal" sem nome: só a pausa da semana. */
export function stripSelahWords(text: string) {
  return text
    .replace(/\bSel[áa] semanal\s*:?\s*pausa e revis[ãa]o/gi, "Pausa e revisão da semana")
    .replace(/\bSel[áa] semanal\b/gi, "Pausa e revisão da semana")
    .replace(/Pausa Sel[áa]/gi, "Pausa e revisão da semana");
}

type CardLike = { title?: string | null; section?: string | null };

/** O Momento Selá sai de todos os lugares. */
export function isSelahCard(card: CardLike) {
  return card.section === "selah" || SELAH.test(card.title ?? "");
}

export function isVisibleCard(card: CardLike) {
  if (isSelahCard(card)) return false;
  return !HIDDEN_CARD_TITLES.has((card.title ?? "").trim());
}

/** Título que a aluna vê. "Capítulo Extra" vira o Capítulo 6. */
export function displayCardTitle(title?: string | null) {
  const value = (title ?? "").trim().replace(/^Capítulo Extra\b/i, "Capítulo 6");
  return numberChapter(value);
}

/** Títulos de blocos de perguntas que saem dos capítulos: as perguntas ficam só na Reflexão final. */
const QUESTION_HEADING =
  /^\s*(?:#{1,6}\s*)?(?:\*\*|__)?\s*(?:Reflex[ãa]o para a jornada|Pergunte a si mesma|Reflex[ãa]o escrita|Reflex[ãa]o final)\s*:?\s*(?:\*\*|__)?\s*:?\s*$/i;
const LIST_LINE = /^\s*(?:[-*•–]|\d+[.)])\s+/;
const QUESTION_LINE = /\?\s*(?:\*\*|\*|_|["”»)])*\s*$/;

/** Tira o título de um bloco de perguntas, a frase que o apresenta e as perguntas. O texto depois delas fica. */
function stripQuestionBlocks(md: string) {
  const out: string[] = [];
  let skipping = false;
  let introAllowed = false;
  for (const line of md.split("\n")) {
    if (QUESTION_HEADING.test(line)) {
      skipping = true;
      introAllowed = true;
      continue;
    }
    if (skipping) {
      const t = line.trim();
      if (!t) continue;
      if (introAllowed && /:\s*$/.test(t) && !QUESTION_LINE.test(t)) {
        introAllowed = false;
        continue;
      }
      if (LIST_LINE.test(t) || QUESTION_LINE.test(t)) {
        introAllowed = false;
        continue;
      }
      skipping = false;
    }
    out.push(line);
  }
  return out.join("\n");
}

/** Trechos inteiros que saem, do parágrafo que começa com `from` até o que termina com `to`. */
const CUT_RANGES: { from: RegExp; to: RegExp }[] = [
  // Carta da Autora do Respira, Alma: o "novo conteúdo" era o Caminhar com Consciência, que saiu.
  { from: /^\s*Existe um novo conte[úu]do/i, to: /na identidade e no prop[óo]sito\.?\s*$/i },
];

function cutRanges(blocks: string[]) {
  const out: string[] = [];
  let cutting: RegExp | null = null;
  for (const block of blocks) {
    if (cutting) {
      if (cutting.test(block)) cutting = null;
      continue;
    }
    const range = CUT_RANGES.find((r) => r.from.test(block));
    if (range) {
      if (!range.to.test(block)) cutting = range.to;
      continue;
    }
    out.push(block);
  }
  return out;
}

const isHeadingBlock = (block: string) => {
  const t = block.trim();
  return !t.includes("\n") && (/^#{1,6}\s/.test(t) || /^(\*\*|__).+(\*\*|__)$/.test(t));
};

/**
 * Limpa os textos que vêm do banco, enquanto o banco não é atualizado:
 * - Momento Selá (inclusive o título do sumário e a frase logo abaixo dele) e o Caminhar com Consciência;
 * - "Você fez uma pausa para integrar" na lista do encerramento do Cadeias;
 * - blocos de perguntas dentro dos capítulos (Reflexão para a jornada, Pergunte a si mesma, Reflexão escrita);
 * - "24 aulas" / "30 dias" na abertura de Confissões de Fé;
 * - o trecho do "novo conteúdo" na Carta da Autora;
 * - "Capítulo Extra" vira Capítulo 6.
 */
export function cleanContent(md?: string | null) {
  if (!md) return md ?? "";
  const text = stripQuestionBlocks(md.replace(/\r\n/g, "\n"))
    .split("\n")
    .filter((line) => !/pausa para integrar/i.test(line))
    .join("\n")
    .replace(/uma jornada de (?:24 aulas|30 dias) de Confiss[õo]es de F[ée]/gi, "uma jornada de Confissões de Fé");
  const blocks = text.split(/\n{2,}/);
  const kept: string[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    if (SELAH.test(block) || /Caminhar com Consci[êe]ncia/i.test(block)) {
      // Um título do Selá leva junto a frase que o descreve.
      if (isHeadingBlock(block) && blocks[i + 1] && !isHeadingBlock(blocks[i + 1])) i++;
      continue;
    }
    if (!block.trim()) continue;
    kept.push(block.replace(/Capítulo Extra\b/g, "Capítulo 6"));
  }
  return cutRanges(kept).join("\n\n");
}

/** Descrição nova dos módulos, enquanto o banco guarda a antiga. */
const MODULE_DESCRIPTIONS: Record<string, string> = {
  "confissoes-de-fe": "Oito capítulos para ativar sua fé e sua identidade em Cristo.",
};

export function displayModuleDescription(slug?: string | null, description?: string | null) {
  return (slug && MODULE_DESCRIPTIONS[slug]) || description || "";
}

export type ModuleFinale = {
  /** Nome do exercício do módulo. */
  exercise: string;
  /** Perguntas do exercício, as mesmas na tela do módulo, no Caderno e nos PDFs. */
  exerciseQuestions: string[];
  /** Três perguntas da Reflexão final. */
  questions: [string, string, string];
};

/** Exercício único e reflexão final de cada módulo (lista de ajustes da Jordana, 28/12). */
export const MODULE_FINALE: Record<string, ModuleFinale> = {
  "cadeias-invisiveis": {
    exercise: "Carta às Mentiras",
    exerciseQuestions: [
      "Escreva uma carta às mentiras que você tem acreditado. Comece com: “Queridas mentiras, por muito tempo eu acreditei em vocês...”",
    ],
    questions: [
      "Quais cadeias invisíveis você identificou?",
      "De onde elas vieram?",
      "O que você deseja fazer com essa consciência?",
    ],
  },
  "confissoes-de-fe": {
    exercise: "Declarações de Verdade",
    exerciseQuestions: [
      "Liste 5 mentiras que você tem acreditado sobre si mesma.",
      "Para cada mentira, escreva a verdade bíblica correspondente.",
      "Escreva uma declaração de fé combinando essas verdades: “Eu sou...”",
    ],
    questions: [
      "Qual confissão mais mexeu com você?",
      "O que mudou na sua forma de pensar, sentir e orar?",
      "Quais promessas precisam ser reativadas?",
    ],
  },
  "respira-alma": {
    exercise: "Ritual de Soltura",
    exerciseQuestions: [
      "Liste tudo que você quer soltar: medos, mágoas, crenças, relacionamentos...",
      "Escreva uma oração de rendição, entregando essas coisas ao Senhor.",
      "Como você se sente depois de soltar?",
    ],
    questions: [
      "O que encontrei em mim que nem sabia que existia?",
      "Como manter viva essa conexão?",
      "Que decisão posso tomar hoje?",
    ],
  },
};

/** Respira, Alma numera os capítulos como os outros módulos (os títulos só existem lá). */
const NUMBERED_CHAPTERS = ["Afogando no Silêncio", "O Sopro da Vida", "Curando com Fé"];

const normalize = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toLowerCase();

/** "Afogando no Silêncio" vira "Capítulo 1 — Afogando no Silêncio". */
function numberChapter(value: string) {
  if (/^Cap[íi]tulo\s+\d/i.test(value)) return value;
  const index = NUMBERED_CHAPTERS.findIndex((name) => normalize(name) === normalize(value));
  return index >= 0 ? `Capítulo ${index + 1} — ${value}` : value;
}

export function finaleFor(slug?: string | null) {
  return slug ? MODULE_FINALE[slug] ?? null : null;
}

/** Chave da reflexão final no Caderno (notebook_entries, seção reading_reflection). */
export function finalReflectionKey(slug: string) {
  return `reflexao-final:${slug}`;
}

/** PDFs que saem da lista: os do Caminhar e os do Momento Selá. */
export function isVisiblePdf(pdf: { title?: string | null; modules?: { slug?: string | null } | null }) {
  if (isRetiredModule(pdf.modules?.slug)) return false;
  return !SELAH.test(pdf.title ?? "");
}
