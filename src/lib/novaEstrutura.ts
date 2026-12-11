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

const SELAH = /\bsel[áa]\b/i;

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
  const value = (title ?? "").trim();
  return value.replace(/^Capítulo Extra\b/i, "Capítulo 6");
}

/**
 * Tira dos textos os parágrafos que citam o Momento Selá ou chamam para o
 * Caminhar com Consciência. A troca definitiva do texto fica para o banco.
 */
export function cleanContent(md?: string | null) {
  if (!md) return md ?? "";
  return md
    .split(/\n{2,}/)
    .filter((block) => !SELAH.test(block) && !/Caminhar com Consci[êe]ncia/i.test(block))
    .map((block) => block.replace(/Capítulo Extra\b/g, "Capítulo 6"))
    .join("\n\n");
}

/** Descrição nova dos módulos, enquanto o banco guarda a antiga. */
const MODULE_DESCRIPTIONS: Record<string, string> = {
  "confissoes-de-fe": "Oito capítulos para ativar sua fé e sua identidade em Cristo.",
};

export function displayModuleDescription(slug?: string | null, description?: string | null) {
  return (slug && MODULE_DESCRIPTIONS[slug]) || description || "";
}

/** Exercício único e reflexão final de cada módulo. */
export const MODULE_FINALE: Record<string, { exercise: string; questions: [string, string, string] }> = {
  "cadeias-invisiveis": {
    exercise: "Carta às Mentiras",
    questions: [
      "Quais cadeias invisíveis você identificou?",
      "De onde elas vieram?",
      "O que você deseja fazer com essa consciência?",
    ],
  },
  "confissoes-de-fe": {
    exercise: "Declarações de Verdade",
    questions: [
      "Qual confissão mais mexeu com você?",
      "O que mudou na sua forma de pensar, sentir e orar?",
      "Quais promessas precisam ser reativadas?",
    ],
  },
  "respira-alma": {
    exercise: "Ritual de Soltura",
    questions: [
      "O que encontrei em mim que nem sabia que existia?",
      "Como manter viva essa conexão?",
      "Que decisão posso tomar hoje?",
    ],
  },
};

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
