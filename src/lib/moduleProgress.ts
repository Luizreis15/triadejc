import { trackFor, trackLessonUnits, trackClosingDays, isLessonDone, type TrackDayRef } from "@/lib/trackCurriculum";

export type ModuleSteps = { done: number; total: number; percent: number };

/**
 * Etapas de um módulo: leituras (cards) mais aulas (ou dias, fora das trilhas).
 * Nas trilhas (Confissões de Fé) contam só os capítulos, como a aluna vê na tela.
 * Contar só os cards fazia Confissões de Fé fechar em 100% com a abertura lida
 * e Caminhar com Consciência aparecer como "0 de 0".
 */
export function countModuleSteps(input: {
  slug?: string | null;
  cardIds: string[];
  days: TrackDayRef[];
  isCardDone: (cardId: string) => boolean;
  isDayDone: (dayId: string) => boolean;
}): ModuleSteps {
  const { slug, cardIds, days, isCardDone, isDayDone } = input;
  let total = cardIds.length;
  let done = cardIds.filter(isCardDone).length;

  const track = trackFor(slug ?? undefined);
  if (track) {
    // Confissões de Fé: as etapas são os capítulos que aparecem na tela (8) e o encerramento, não as aulas.
    const units = trackLessonUnits(track.curriculum, days);
    const chapters = new Map<number, boolean>();
    for (const unit of units) {
      const doneSoFar = chapters.get(unit.module.index) ?? true;
      chapters.set(unit.module.index, doneSoFar && isLessonDone(unit, isDayDone));
    }
    total = chapters.size;
    done = [...chapters.values()].filter(Boolean).length;
    // O dia de encerramento (Confissões de Fé: dia 30) conta como mais uma etapa, depois dos capítulos.
    const closing = trackClosingDays(track, days);
    total += closing.length;
    done += closing.filter((day) => isDayDone(day.id)).length;
  } else {
    total += days.length;
    done += days.filter((day) => isDayDone(day.id)).length;
  }

  return { done, total, percent: total > 0 ? Math.round((done / total) * 100) : 0 };
}
