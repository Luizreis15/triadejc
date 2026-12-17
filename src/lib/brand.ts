// Nome definitivo escolhido pela Jordana (dez/2026). O banco ainda guarda "Jornada Única";
// a troca no banco fica para um SQL que o Edu aprova e roda.
export const BRAND_NAME = "Jornada de Transformação Interior";
export const BRAND_TAGLINE = "Um olhar para dentro. Uma vida a partir de Cristo.";

const LEGACY_PRODUCT_NAMES = new Set(["Jornada Única", "Jornada Unica", "Alma Leve"]);

export function displayProductName(name: string | null | undefined): string {
  if (!name) return BRAND_NAME;
  return LEGACY_PRODUCT_NAMES.has(name.trim()) ? BRAND_NAME : name;
}
