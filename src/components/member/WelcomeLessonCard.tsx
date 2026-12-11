import { useState } from "react";
import { Play, X } from "lucide-react";
import { VideoPlayer, VIDEOS_ENABLED } from "./VideoPlayer";
import jordanaBoasVindas from "@/assets/alma-leve/jordana-boas-vindas.jpg";
import { cn } from "@/lib/utils";

interface WelcomeLessonCardProps {
  /** Nome do módulo, para o texto do card. Sem nome, o card fala da jornada toda. */
  moduleName?: string;
  videoUrl?: string | null;
  /** Mostra o X para a aluna esconder o card (usado no Início). */
  onDismiss?: () => void;
  className?: string;
}

/**
 * Card fixo no topo de cada módulo: a aula de boas-vindas da Jordana.
 * Enquanto o vídeo não existe (ou os vídeos estão desligados), mostra "Em breve".
 */
export function WelcomeLessonCard({ moduleName, videoUrl, onDismiss, className }: WelcomeLessonCardProps) {
  const [open, setOpen] = useState(false);
  const canPlay = VIDEOS_ENABLED && !!videoUrl;

  const title = moduleName ? `Boas-vindas a ${moduleName}` : "Boas-vindas, mulher amada";
  const line = moduleName
    ? "Antes de começar, a Jordana conta por que este módulo existe e o que ele pode abrir em você."
    : "Uma conversa de coração para coração antes do primeiro passo da sua jornada.";

  return (
    <section className={cn("al-welcome p-4", className)} aria-label="Aula de boas-vindas com a Jordana">
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="absolute right-3 top-3 z-10 grid h-8 w-8 place-items-center rounded-full bg-white/10 text-white/80 transition hover:bg-white/20"
          aria-label="Esconder boas-vindas"
        >
          <X className="h-4 w-4" />
        </button>
      )}

      {open && canPlay ? (
        <div className="space-y-3">
          <VideoPlayer videoUrl={videoUrl ?? undefined} title={title} className="rounded-xl" />
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-xs font-semibold text-[hsl(41_67%_72%)] underline-offset-4 hover:underline"
          >
            Fechar vídeo
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-4">
          <div className="al-welcome-photo h-28 w-24 shrink-0">
            <img src={jordanaBoasVindas} alt="Jordana Cantarelli sorrindo" loading="lazy" />
            {canPlay && (
              <span className="al-welcome-play" aria-hidden="true">
                <Play className="h-4 w-4 translate-x-[1px]" fill="currentColor" />
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-2 pr-6">
            <span className="al-welcome-badge">
              <span className="al-welcome-dot" />
              {canPlay ? "Aula da Jordana" : "Aula da Jordana · em breve"}
            </span>
            <h2 className="text-lg font-semibold leading-snug text-[hsl(39_35%_95%)]">{title}</h2>
            <p className="text-sm leading-relaxed text-[hsl(220_22%_82%)]">{line}</p>
            {canPlay && (
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="inline-flex items-center gap-2 rounded-full bg-[hsl(41_67%_66%)] px-4 py-2 text-sm font-bold text-[hsl(220_47%_13%)] transition hover:brightness-105"
              >
                <Play className="h-3.5 w-3.5" fill="currentColor" />
                Assistir agora
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
