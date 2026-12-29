import { ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { BookOpen, CheckCircle2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMemberTheme } from "@/components/member/MemberTheme";
import { cleanContent } from "@/lib/novaEstrutura";
import type { ModuleDay } from "@/hooks/useModuleDays";
import { cn } from "@/lib/utils";

type ShellProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kicker: string;
  title: string;
  children: ReactNode;
  footer: ReactNode;
};

/** Telinha por cima do módulo, com o botão de concluir sempre à vista. */
export function ChapterOverlayShell({ open, onOpenChange, kicker, title, children, footer }: ShellProps) {
  const { theme } = useMemberTheme();
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-foreground/45 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          className={cn(
            "member-shell fixed inset-0 z-[60] flex flex-col outline-none",
            "data-[state=open]:animate-in data-[state=closed]:animate-out",
            "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
            "data-[state=closed]:slide-out-to-bottom-8 data-[state=open]:slide-in-from-bottom-8 duration-300",
            theme === "dark" && "member-dark",
          )}
        >
          <DialogPrimitive.Description className="sr-only">Capítulo aberto por cima do módulo.</DialogPrimitive.Description>
          <header className="shrink-0 border-b border-border/60 bg-background/95 px-4 pb-3 pt-4 backdrop-blur-lg">
            <div className="mx-auto flex max-w-lg items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">{kicker}</p>
                <DialogPrimitive.Title className="truncate font-serif text-lg font-semibold text-foreground">
                  {title}
                </DialogPrimitive.Title>
              </div>
              <DialogPrimitive.Close className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
                <X className="h-5 w-5" />
                <span className="sr-only">Fechar</span>
              </DialogPrimitive.Close>
            </div>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto max-w-lg space-y-6 px-5 py-8">{children}</div>
          </div>
          <footer className="shrink-0 border-t border-border/60 bg-background/95 px-4 py-4 backdrop-blur-lg">
            <div className="mx-auto max-w-lg">{footer}</div>
          </footer>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export type ThemeLesson = { title: string; days: ModuleDay[] };

type ThemeChapterOverlayProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  chapterNumber: number;
  themeTitle: string;
  lessons: ThemeLesson[];
  declarationLabel: string;
  done: boolean;
  completing: boolean;
  onComplete: () => void;
  /** Texto acima do título. Padrão: "Capítulo N". O encerramento usa "Encerramento". */
  kicker?: string;
  completeLabel?: string;
  doneLabel?: string;
};

/** Confissões de Fé: o tema inteiro vira um capítulo, lido de uma vez. */
export function ThemeChapterOverlay({
  open,
  onOpenChange,
  chapterNumber,
  themeTitle,
  lessons,
  declarationLabel,
  done,
  completing,
  onComplete,
  kicker,
  completeLabel = "Concluir capítulo",
  doneLabel = "Capítulo concluído",
}: ThemeChapterOverlayProps) {
  return (
    <ChapterOverlayShell
      open={open}
      onOpenChange={onOpenChange}
      kicker={kicker ?? `Capítulo ${chapterNumber}`}
      title={themeTitle}
      footer={
        done ? (
          <Button variant="secondary" className="h-12 w-full" disabled>
            <CheckCircle2 className="mr-2 h-4 w-4" />
            {doneLabel}
          </Button>
        ) : (
          <Button className="member-read-cta h-12 w-full" onClick={onComplete} disabled={completing}>
            <CheckCircle2 className="mr-2 h-4 w-4" />
            {completing ? "Concluindo..." : completeLabel}
          </Button>
        )
      }
    >
      {lessons.map((lesson, index) => (
        <section key={lesson.title} className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
              {index + 1}
            </span>
            <h2 className="font-serif text-xl font-semibold text-foreground">{lesson.title}</h2>
          </div>
          {lesson.days.map((day) => (
            <div key={day.id} className="space-y-4">
              {lesson.days.length > 1 && (
                <h3 className="font-serif text-lg font-semibold text-foreground">{day.title}</h3>
              )}
              {day.verse_reference && (
                <div className="space-y-2 rounded-2xl border border-primary/20 bg-primary/5 p-5">
                  {day.verse_text && (
                    <p className="font-serif text-lg italic leading-relaxed text-foreground">“{day.verse_text}”</p>
                  )}
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-5 w-5 text-primary" />
                    <span className="font-serif font-semibold text-primary">
                      {day.verse_reference}
                      {day.verse_text ? " (NVI)" : ""}
                    </span>
                  </div>
                </div>
              )}
              <div className="member-reading-prose space-y-0 text-foreground">
                {cleanContent(day.message_text)
                  .split("\n")
                  .map((line, i) => (
                    <p key={i} className={cn("leading-relaxed", line.trim() === "" ? "h-4" : "")}>
                      {line}
                    </p>
                  ))}
              </div>
              {day.confession_text && (
                <div className="space-y-1 rounded-2xl border border-accent/35 bg-accent/10 p-5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[hsl(var(--al-gold-text))]">
                    {declarationLabel}
                  </p>
                  <p className="font-serif italic leading-relaxed text-foreground">“{day.confession_text}”</p>
                </div>
              )}
            </div>
          ))}
          {index < lessons.length - 1 && <div className="mx-auto h-px w-16 bg-border" />}
        </section>
      ))}
    </ChapterOverlayShell>
  );
}
