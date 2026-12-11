// Nome provisório do produto na área de membros. O banco ainda guarda "Jornada Única";
// a troca definitiva do nome no banco espera a decisão da Jordana.
export const BRAND_NAME = "Alma Leve";

const LEGACY_PRODUCT_NAMES = new Set(["Jornada Única", "Jornada Unica"]);

export function displayProductName(name: string | null | undefined): string {
  if (!name) return BRAND_NAME;
  return LEGACY_PRODUCT_NAMES.has(name.trim()) ? BRAND_NAME : name;
}
