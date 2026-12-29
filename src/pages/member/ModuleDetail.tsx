import { useParams, Link, useSearchParams, Navigate, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, BookOpen, PenLine, CheckCircle2, Sparkles, Lock, ChevronRight, Feather, FileDown, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/member";
import { WelcomeLessonCard } from "@/components/member/WelcomeLessonCard";
import { MarkdownPreview } from "@/components/member/MarkdownPreview";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useProgress } from "@/hooks/useProgress";
import { useModuleDays } from "@/hooks/useModuleDays";
import { MemberEmptyState, MemberErrorState } from "@/components/member/MemberState";
import { ReadingOverlay } from "@/components/member/ReadingOverlay";
import { toast } from "@/hooks/use-toast";
import { useQuery as useRQQuery } from "@tanstack/react-query";
import ProductDetail from "./ProductDetail";
import { trackFor, trackLessonUnits, trackClosingDays, isLessonDone } from "@/lib/trackCurriculum";
import { withNviVerse } from "@/lib/confissoesVersiculos";
import { ThemeChapterOverlay } from "@/components/member/ChapterOverlay";
import { FinalReflectionOverlay, useFinalReflection, reflectionHasText } from "@/components/member/FinalReflection";
import { useAuth } from "@/hooks/useAuth";
import { isRetiredModule, isVisibleCard, isSelahCard, displayCardTitle, displayModuleDescription, finaleFor, cleanContent } from "@/lib/novaEstrutura";
import { buildJornadaPdf, pdfFileName, JORNADA_NAME, type PdfPart } from "@/lib/jornadaPdf";
import { countModuleSteps } from "@/lib/moduleProgress";
import { useEntitledCatalog } from "@/hooks/useEntitledCatalog";

// Define the card type with section
interface ModuleCard {
  id: string;
  module_id: string;
  title: string;
  type: string;
  section: string | null;
  order_index: number;
  content_md: string | null;
  video_url: string | null;
  cta_label: string | null;
  cta_url: string | null;
  created_at: string;
}

export default function ModuleDetail() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  
  // Refs for scroll
  const introRef = useRef<HTMLDivElement>(null);
  const readingRef = useRef<HTMLDivElement>(null);
  const closureRef = useRef<HTMLDivElement>(null);
  const activityRef = useRef<HTMLDivElement>(null);
  const [readingCardId, setReadingCardId] = useState<string | null>(null);
  const [openChapter, setOpenChapter] = useState<number | null>(null);
  const [closingOpen, setClosingOpen] = useState(false);
  const navigate = useNavigate();
  const [completingChapter, setCompletingChapter] = useState(false);
  const [reflectionOpen, setReflectionOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const cardId = searchParams.get("ler");
    if (!cardId) return;
    setReadingCardId(cardId);
    const next = new URLSearchParams(searchParams);
    next.delete("ler");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  // Fetch module
  const { data: module, isLoading: moduleLoading, isError: moduleError, refetch: refetchModule } = useQuery({
    queryKey: ["module", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("modules")
        .select("*")
        .eq("slug", slug)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!slug,
  });

  // Check if this module has product_chapters (chapter-based product like Respira Alma)
  const { data: hasChapters } = useRQQuery({
    queryKey: ["has-product-chapters", module?.id],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("product_chapters")
        .select("id", { count: "exact", head: true })
        .eq("module_id", module!.id);
      if (error) throw error;
      return (count ?? 0) > 0;
    },
    enabled: !!module?.id,
  });

  // Fetch module cards
  const { data: cards = [], isLoading: cardsLoading } = useQuery({
    queryKey: ["module-cards", module?.id],
    queryFn: async () => {
      if (!module?.id) return [];
      const { data, error } = await supabase
        .from("module_cards")
        .select("*")
        .eq("module_id", module.id)
        .order("order_index");
      if (error) throw error;
      // Momento Selá e leituras que saíram ficam guardados no banco, mas fora da tela.
      return (data as ModuleCard[]).filter(isVisibleCard);
    },
    enabled: !!module?.id,
  });

  // Use progress hook
  const { isCardCompleted, markCardComplete } = useProgress(module?.id);
  
  // Use module days hook
  const { days: allModuleDays, isDayCompleted, markDayComplete } = useModuleDays(module?.id);
  // Versículos de Confissões de Fé por extenso (NVI) enquanto o banco não tiver o texto.
  const moduleDays = allModuleDays
    .filter((day) => !isSelahCard({ title: day.title }))
    .map((day) => withNviVerse(slug, day));

  // Calculate progress based on actual completions
  // Leituras e aulas contam juntas: um módulo de aulas não fecha só com a abertura lida.
  const steps = countModuleSteps({
    slug,
    cardIds: cards.map((card) => card.id),
    days: moduleDays,
    isCardDone: isCardCompleted,
    isDayDone: isDayCompleted,
  });
  const totalCards = steps.total;
  const completedCards = steps.done;
  const progressPercent = steps.percent;

  // Ao fechar o módulo, a aluna vê qual é o próximo na ordem da Jornada.
  const { modules: journeyModules } = useEntitledCatalog();
  const moduleDone = steps.total > 0 && steps.done >= steps.total;
  const nextModule = module
    ? journeyModules
        .filter((item) => item.product_id === module.product_id && item.order_index > module.order_index)
        .sort((a, b) => a.order_index - b.order_index)[0]
    : undefined;

  // Estrutura nova: Abertura, Capítulos, Exercício, Reflexão final, Encerramento.
  const introCards = cards.filter(c => c.section === "intro");
  const readingCards = cards.filter(c => c.section === "reading");
  const closureCards = cards.filter(c => c.section === "closure");
  const activityCards = cards.filter(c => c.section === "activity");

  // Confissões de Fé: cada tema vira um capítulo, lido inteiro numa tela.
  const track = trackFor(slug);
  const units = track ? trackLessonUnits(track.curriculum, moduleDays) : [];
  const chapters = track
    ? track.curriculum
        .map((theme) => {
          const themeUnits = units.filter((unit) => unit.module.index === theme.index);
          return {
            title: theme.title,
            lessons: themeUnits.map((unit) => ({ title: unit.lesson.title, days: unit.days })),
            dayIds: themeUnits.flatMap((unit) => unit.days.map((day) => day.id)),
            done: themeUnits.length > 0 && themeUnits.every((unit) => isLessonDone(unit, isDayCompleted)),
          };
        })
        .filter((chapter) => chapter.lessons.length > 0)
    : [];
  // Fora das trilhas, dias soltos ainda abrem pela página do dia.
  const looseDays = track ? [] : moduleDays;
  // Confissões de Fé: o dia 30 ("Você continua") fecha o módulo no Encerramento, depois da Reflexão final.
  const closingDays = trackClosingDays(track, moduleDays);
  const closingUnlocked = chapters.length === 0 || chapters.every((chapter) => chapter.done);
  const currentChapterIndex = chapters.findIndex((chapter) => !chapter.done);
  const currentReadingId = readingCards.find((card) => !isCardCompleted(card.id))?.id;

  const finale = finaleFor(slug);
  const { data: reflectionEntry } = useFinalReflection(slug ?? "");
  const reflectionSaved = reflectionHasText(reflectionEntry?.content_md);

  // O exercício conta como feito quando há resposta escrita no Caderno (ou a atividade antiga foi marcada).
  const { user } = useAuth();
  const { data: exerciseWritten = false } = useRQQuery({
    queryKey: ["exercise-entries", user?.id, slug],
    enabled: !!user?.id && !!slug && !!finale,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notebook_entries")
        .select("content_md")
        .eq("user_id", user!.id)
        .eq("section", "exercise")
        .eq("module_slug", slug!)
        .eq("exercise_type", `exercicio:${slug}`);
      if (error) throw error;
      return (data ?? []).some((row) => {
        try {
          const parsed: unknown = JSON.parse(row.content_md ?? "");
          if (Array.isArray(parsed)) return parsed.some((v) => typeof v === "string" && v.trim());
        } catch {
          /* texto solto */
        }
        return !!row.content_md?.trim();
      });
    },
  });
  const exerciseDone = exerciseWritten || activityCards.some((card) => isCardCompleted(card.id));

  const completeChapter = async (index: number) => {
    const chapter = chapters[index];
    if (!chapter || !slug) return;
    setCompletingChapter(true);
    try {
      for (const dayId of chapter.dayIds) {
        if (!isDayCompleted(dayId)) {
          await markDayComplete.mutateAsync({ dayId, moduleSlug: slug });
        }
      }
      toast({ title: "Capítulo concluído ✨", description: "Seu progresso foi salvo." });
    } catch {
      toast({ title: "Erro ao salvar", description: "Tente novamente.", variant: "destructive" });
    } finally {
      setCompletingChapter(false);
    }
  };

  const completeClosingDays = async () => {
    if (!slug || closingDays.length === 0) return;
    setCompletingChapter(true);
    try {
      for (const day of closingDays) {
        if (!isDayCompleted(day.id)) {
          await markDayComplete.mutateAsync({ dayId: day.id, moduleSlug: slug });
        }
      }
      toast({ title: "Jornada concluída ✨", description: "Seu certificado já está liberado." });
      setClosingOpen(false);
      setTimeout(() => navigate("/membros/app/conclusao"), 1200);
    } catch {
      toast({ title: "Erro ao salvar", description: "Tente novamente.", variant: "destructive" });
    } finally {
      setCompletingChapter(false);
    }
  };

  // O módulo inteiro em PDF, na ordem da tela: abertura, capítulos, exercício, reflexão e encerramento.
  const downloadModulePdf = async () => {
    if (!module) return;
    setDownloading(true);
    try {
      const parts: PdfPart[] = [];
      const cardPart = (label: string, card: ModuleCard) => {
        parts.push({ kind: "section", label, title: displayCardTitle(card.title) });
        if (card.content_md) parts.push({ kind: "markdown", text: cleanContent(card.content_md) });
      };
      introCards.forEach((card) => cardPart("Abertura", card));
      readingCards.forEach((card) => cardPart("Capítulo", card));
      const dayParts = (day: (typeof moduleDays)[number], withTitle: boolean) => {
        if (withTitle) parts.push({ kind: "title", text: day.title });
        if (day.verse_reference) {
          parts.push({
            kind: "verse",
            text: day.verse_text ? `"${day.verse_text}"` : "",
            reference: `${day.verse_reference}${day.verse_text ? " (NVI)" : ""}`,
          });
        }
        // As mensagens usam uma quebra de linha por parágrafo.
        const message = cleanContent(day.message_text).replace(/\n+/g, "\n\n");
        if (message.trim()) parts.push({ kind: "markdown", text: message });
        if (day.confession_text) {
          parts.push({ kind: "callout", label: track?.declarationLabel ?? "Confissão de Fé", text: `"${day.confession_text}"` });
        }
      };
      chapters.forEach((chapter, index) => {
        parts.push({ kind: "section", label: `Capítulo ${index + 1}`, title: chapter.title });
        chapter.lessons.forEach((lesson) => {
          parts.push({ kind: "title", text: lesson.title });
          lesson.days.forEach((day) => dayParts(day, lesson.days.length > 1));
        });
      });
      looseDays.forEach((day) => {
        parts.push({ kind: "section", label: `Dia ${day.day_number}`, title: day.title });
        dayParts(day, false);
      });
      if (finale) {
        parts.push({ kind: "section", label: "Exercício", title: finale.exercise });
        parts.push({ kind: "questions", items: [...finale.exerciseQuestions], lines: 7, fill: true });
        parts.push({ kind: "note", text: "Você também pode escrever o exercício no seu Caderno, na área de membros, para ele ficar guardado." });
      }
      if (finale) {
        parts.push({ kind: "section", label: "Reflexão final", title: "Antes de fechar o módulo" });
        parts.push({ kind: "questions", items: [...finale.questions], lines: 6, fill: true });
      }
      closingDays.forEach((day) => {
        parts.push({ kind: "section", label: "Encerramento", title: day.title });
        dayParts(day, false);
      });
      closureCards.forEach((card) => cardPart("Encerramento", card));

      await buildJornadaPdf({
        kicker: JORNADA_NAME,
        title: module.title,
        subtitle: displayModuleDescription(module.slug, module.description) || undefined,
        runningTitle: `${JORNADA_NAME} · ${module.title}`,
        parts,
        fileName: pdfFileName(module.title),
      });
    } catch {
      toast({ title: "Não foi possível gerar o PDF", description: "Tente novamente.", variant: "destructive" });
    } finally {
      setDownloading(false);
    }
  };

  // Scroll to section helper
  const scrollToSection = (ref: React.RefObject<HTMLDivElement>) => {
    ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // Handle card completion
  const handleCompleteCard = async (cardId: string) => {
    if (!module?.id) return;
    try {
      await markCardComplete.mutateAsync({ cardId, moduleId: module.id });
      toast({
        title: "Etapa concluída! ✨",
        description: "Seu progresso foi salvo.",
      });
    } catch {
      toast({
        title: "Erro ao salvar",
        description: "Tente novamente.",
        variant: "destructive",
      });
    }
  };

  // Caminhar com Consciência saiu da Jornada. O progresso fica guardado no banco.
  if (isRetiredModule(slug)) {
    return <Navigate to="/membros/app" replace />;
  }

  if (moduleError) {
    return (
      <MemberErrorState
        onRetry={() => {
          void refetchModule();
        }}
      />
    );
  }

  if (moduleLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="aspect-video w-full rounded-2xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
      </div>
    );
  }

  if (!module) {
    return (
      <div className="space-y-4">
        <MemberEmptyState
          title="Módulo indisponível"
          body="Este módulo não está disponível para a sua conta."
        />
        <div className="text-center">
          <Link to="/membros/app/modulos">
            <Button variant="ghost">Voltar para módulos</Button>
          </Link>
        </div>
      </div>
    );
  }

  // Capítulos antigos só cobrem o módulo enquanto não há cards.
  // Respira Alma passou a ter module_cards; a leitura é o card, não o ProductDetail.
  if (hasChapters && cardsLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="aspect-video w-full rounded-2xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
      </div>
    );
  }

  if (hasChapters && cards.length === 0) {
    return <ProductDetail module={module} />;
  }

  return (
    <div className="space-y-8">
      {/* Back Button */}
      <Link to="/membros/app" className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
        <ArrowLeft className="w-4 h-4" />
        <span className="text-sm">Voltar</span>
      </Link>

      {/* Aula de boas-vindas da Jordana no topo de todo módulo */}
      <WelcomeLessonCard moduleName={module.title} videoUrl={module.welcome_video_url} />

      {/* Module Header */}
      <section className="space-y-3">
        <h1 className="font-serif text-2xl font-semibold text-foreground">
          {module.title}
        </h1>
        {displayModuleDescription(module.slug, module.description) && (
          <p className="text-muted-foreground leading-relaxed">
            {displayModuleDescription(module.slug, module.description)}
          </p>
        )}
        
        {/* Progress */}
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-muted-foreground">Progresso do módulo</span>
            <span className="text-lg font-serif font-semibold text-primary">{progressPercent}%</span>
          </div>
          <ProgressBar value={progressPercent} size="md" />
          <p className="text-xs text-muted-foreground mt-2">
            {completedCards} de {totalCards} etapas
          </p>
        </div>
      </section>

      {/* ABERTURA */}
      {introCards.length > 0 && (
        <div ref={introRef}>
          <ContentSection title="Abertura" icon={<Sparkles className="w-5 h-5 text-primary" />}>
            {introCards.map((card) => (
              <ContentCard
                key={card.id}
                card={card}
                isCompleted={isCardCompleted(card.id)}
                onRead={() => setReadingCardId(card.id)}
                isIntro
              />
            ))}
          </ContentSection>
        </div>
      )}

      {/* CAPÍTULOS: leituras numeradas, ou os temas de Confissões de Fé */}
      {(readingCards.length > 0 || chapters.length > 0 || looseDays.length > 0) && (
        <div ref={readingRef}>
          <ContentSection title="Capítulos" icon={<BookOpen className="w-5 h-5 text-primary" />}>
            {readingCards.map((card) => (
              <ContentCard
                key={card.id}
                card={card}
                isCompleted={isCardCompleted(card.id)}
                isCurrent={card.id === currentReadingId}
                onRead={() => setReadingCardId(card.id)}
              />
            ))}
            {chapters.map((chapter, index) => {
              const unlocked = index === 0 || chapter.done || chapters[index - 1].done;
              const isCurrent = index === currentChapterIndex;
              return (
                <ChapterRow
                  key={chapter.title}
                  number={index + 1}
                  title={chapter.title}
                  subtitle={`${chapter.lessons.length} ${chapter.lessons.length === 1 ? "leitura" : "leituras"}`}
                  done={chapter.done}
                  current={isCurrent}
                  locked={!unlocked}
                  onOpen={() => setOpenChapter(index)}
                />
              );
            })}
            {looseDays.map((day) => (
              <Link
                key={day.id}
                to={`/membros/app/modulos/${slug}/dia/${day.id}`}
                className="block p-4 rounded-xl border bg-card border-border/50 hover:border-primary/30 transition-colors"
              >
                <h3 className="font-medium text-foreground">{day.title}</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {isDayCompleted(day.id) ? "Concluído" : `Dia ${day.day_number}`}
                </p>
              </Link>
            ))}
          </ContentSection>
        </div>
      )}

      {/* EXERCÍCIO DO MÓDULO: o mesmo nos três módulos, entre Capítulos e Reflexão final */}
      {finale && slug && (
        <div ref={activityRef}>
          <ContentSection title={`Exercício · ${finale.exercise}`} icon={<PenLine className="w-5 h-5 text-accent" />}>
            <ExerciseBlock questions={finale.exerciseQuestions} moduleSlug={slug} isCompleted={exerciseDone} />
          </ContentSection>
        </div>
      )}

      {/* REFLEXÃO FINAL: três perguntas, uma vez, que vão para o Caderno */}
      {finale && (
        <ContentSection title="Reflexão final" icon={<Feather className="w-5 h-5 text-primary" />}>
          <div className={cn(
            "p-5 rounded-xl border space-y-3",
            reflectionSaved ? "bg-accent/10 border-accent/35" : "bg-card border-primary/20"
          )}>
            <ol className="space-y-1.5 text-sm text-muted-foreground list-decimal pl-5">
              {finale.questions.map((question) => (
                <li key={question}>{question}</li>
              ))}
            </ol>
            <Button
              type="button"
              variant={reflectionSaved ? "outline" : "default"}
              className="member-read-cta w-full"
              onClick={() => setReflectionOpen(true)}
            >
              {reflectionSaved ? (
                <><CheckCircle2 className="w-4 h-4 mr-2" />Ver minha reflexão</>
              ) : (
                <><PenLine className="w-4 h-4 mr-2" />Escrever minha reflexão</>
              )}
            </Button>
            <p className="text-xs text-muted-foreground text-center">
              Suas respostas ficam guardadas no seu Caderno.
            </p>
          </div>
        </ContentSection>
      )}

      {/* ENCERRAMENTO: em Confissões de Fé, o dia 30 vem primeiro, depois da Reflexão final */}
      {(closureCards.length > 0 || closingDays.length > 0) && (
        <div ref={closureRef}>
          <ContentSection
            title="Encerramento"
            icon={<Sparkles className="w-5 h-5 text-[hsl(var(--al-earth))]" />}
            className="bg-gradient-to-br from-[hsl(var(--al-earth)/0.06)] to-[hsl(var(--al-gold)/0.06)] -mx-4 px-4 py-6 rounded-2xl"
          >
            {closingDays.map((day) => (
              <ClosingDayCard
                key={day.id}
                title={day.title}
                verseReference={day.verse_reference}
                isCompleted={isDayCompleted(day.id)}
                locked={!closingUnlocked && !isDayCompleted(day.id)}
                onRead={() => setClosingOpen(true)}
              />
            ))}
            {closureCards.map((card) => (
              <ClosureCard
                key={card.id}
                card={card}
                isCompleted={isCardCompleted(card.id)}
                onRead={() => setReadingCardId(card.id)}
              />
            ))}
          </ContentSection>
        </div>
      )}

      {moduleDone && (
        <section className="rounded-2xl border border-accent/35 bg-accent/10 p-5 text-center space-y-3">
          <p className="font-serif text-lg font-semibold text-foreground">Você concluiu {module.title} 🎉</p>
          {nextModule ? (
            <>
              <p className="text-sm text-muted-foreground">
                O próximo passo da sua Jornada é {nextModule.title}. Siga quando sentir que é o momento.
              </p>
              <Link to={`/membros/app/modulos/${nextModule.slug}`}>
                <Button className="h-12 w-full">Ir para {nextModule.title}</Button>
              </Link>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Este é o último módulo da Jornada. Volte às leituras sempre que precisar.
            </p>
          )}
        </section>
      )}

      {(cards.length > 0 || moduleDays.length > 0) && (
        <section className="rounded-2xl border border-border/60 bg-card p-5 text-center space-y-3">
          <p className="font-serif text-lg font-semibold text-foreground">Este módulo em PDF</p>
          <p className="text-sm text-muted-foreground">
            O conteúdo completo, com espaço para escrever a reflexão final à mão.
          </p>
          <Button variant="outline" className="h-12 w-full" onClick={() => void downloadModulePdf()} disabled={downloading}>
            {downloading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileDown className="mr-2 h-4 w-4" />}
            {downloading ? "Gerando o PDF..." : "Baixar este módulo em PDF"}
          </Button>
        </section>
      )}

      {cards.length === 0 && moduleDays.length === 0 && (
        <MemberEmptyState
          title="Conteúdo em preparação"
          body="O conteúdo deste módulo ainda não foi publicado. Volte em breve."
        />
      )}

      <ReadingOverlay
        cardId={readingCardId}
        moduleSlug={slug}
        open={readingCardId !== null}
        onOpenChange={(open) => {
          if (!open) setReadingCardId(null);
        }}
      />

      {openChapter !== null && chapters[openChapter] && (
        <ThemeChapterOverlay
          open
          onOpenChange={(open) => {
            if (!open) setOpenChapter(null);
          }}
          chapterNumber={openChapter + 1}
          themeTitle={chapters[openChapter].title}
          lessons={chapters[openChapter].lessons}
          declarationLabel={track?.declarationLabel ?? "Confissão de Fé"}
          done={chapters[openChapter].done}
          completing={completingChapter}
          onComplete={() => void completeChapter(openChapter)}
        />
      )}

      {closingOpen && closingDays.length > 0 && (
        <ThemeChapterOverlay
          open
          onOpenChange={(open) => {
            if (!open) setClosingOpen(false);
          }}
          chapterNumber={chapters.length + 1}
          kicker="Encerramento"
          themeTitle={closingDays[0].title}
          lessons={closingDays.map((day) => ({ title: day.title, days: [day] }))}
          declarationLabel={track?.declarationLabel ?? "Confissão de Fé"}
          done={closingDays.every((day) => isDayCompleted(day.id))}
          completing={completingChapter}
          completeLabel="Concluir a Jornada"
          doneLabel="Encerramento concluído"
          onComplete={() => void completeClosingDays()}
        />
      )}

      {finale && slug && (
        <FinalReflectionOverlay
          moduleSlug={slug}
          moduleTitle={module.title}
          questions={finale.questions}
          open={reflectionOpen}
          onOpenChange={setReflectionOpen}
        />
      )}
    </div>
  );
}

// Content Section Component
function ContentSection({ 
  title, 
  icon,
  className,
  children 
}: { 
  title: string; 
  icon?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("space-y-3", className)}>
      <div className="flex items-center gap-2">
        {icon}
        <h2 className="font-serif text-lg font-semibold text-foreground">{title}</h2>
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

// Content Card Component
function ContentCard({
  card,
  isCompleted,
  onRead,
  isIntro,
  isCurrent
}: {
  card: ModuleCard;
  isCompleted?: boolean;
  onRead: () => void;
  isIntro?: boolean;
  isCurrent?: boolean;
}) {
  return (
    <div className={cn(
      "p-4 rounded-xl border transition-colors",
      (isIntro || isCurrent) && !isCompleted
        ? "bg-gradient-to-br from-primary/5 to-accent/5 border-primary/30"
        : "bg-card border-border/50 hover:border-primary/30"
    )}>
      <div className="flex items-center gap-3">
        <div className={cn(
          "w-10 h-10 rounded-lg flex items-center justify-center",
          isCompleted ? "bg-accent/15" : isIntro ? "bg-primary/20" : "bg-primary/10"
        )}>
          {isCompleted ? (
            <CheckCircle2 className="w-5 h-5 text-accent" />
          ) : (
            <BookOpen className="w-5 h-5 text-primary" />
          )}
        </div>
        <div className="flex-1">
          <h3 className={cn(
            "font-medium",
            isCompleted ? "text-muted-foreground" : "text-foreground"
          )}>{displayCardTitle(card.title)}</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isCompleted ? "Concluído" : isIntro ? (/comece por aqui/i.test(card.title ?? "") ? "Leitura de abertura" : "Comece por aqui") : isCurrent ? "Você está aqui" : "~5 min de leitura"}
          </p>
        </div>
        <button
          type="button"
          onClick={onRead}
          className={cn(
            "member-read-cta px-3 py-1.5 text-xs font-medium rounded-lg",
            isCompleted
              ? "bg-muted text-muted-foreground hover:bg-muted/80"
              : isIntro || isCurrent
                ? "bg-primary text-primary-foreground hover:bg-primary/90"
                : "bg-primary/10 text-primary hover:bg-primary/20"
          )}
        >
          {isCompleted ? "Reler" : "Ler"}
        </button>
      </div>
    </div>
  );
}

// Closure Card Component
function ClosureCard({
  card,
  isCompleted,
  onRead
}: {
  card: ModuleCard;
  isCompleted?: boolean;
  onRead: () => void;
}) {
  return (
    <div className={cn(
      "p-5 rounded-xl border space-y-4",
      isCompleted 
        ? "bg-accent/10 border-accent/35" 
        : "bg-card border-[hsl(var(--al-earth)/0.3)]"
    )}>
      <div className="flex items-start gap-2">
        {isCompleted ? (
          <CheckCircle2 className="w-5 h-5 text-accent mt-0.5 shrink-0" />
        ) : (
          <Sparkles className="w-5 h-5 text-[hsl(var(--al-earth))] mt-0.5 shrink-0" />
        )}
        <h3 className={cn(
          "font-serif text-lg font-medium",
          isCompleted ? "text-muted-foreground" : "text-foreground"
        )}>{card.title}</h3>
      </div>
      
      {card.content_md && (
        <MarkdownPreview content={cleanContent(card.content_md)} lineClamp={4} className="pl-7" />
      )}
      
      <div className="flex gap-2 pl-7">
        <Button
          type="button"
          variant={isCompleted ? "outline" : "default"}
          size="sm"
          className={cn("member-read-cta w-full", !isCompleted && "bg-[hsl(var(--al-earth))] text-white hover:bg-[hsl(var(--al-earth-2))]")}
          onClick={onRead}
        >
          <BookOpen className="w-4 h-4 mr-2" />
          {isCompleted ? "Reler" : "Ler encerramento"}
        </Button>
      </div>

      {!isCompleted && (
        <p className="text-xs text-[hsl(var(--al-earth)/0.8)] text-center italic">
          "Continue quando sentir que é o momento."
        </p>
      )}
    </div>
  );
}

// Encerramento de Confissões de Fé: o dia 30, lido depois da Reflexão final
function ClosingDayCard({
  title,
  verseReference,
  isCompleted,
  locked,
  onRead,
}: {
  title: string;
  verseReference: string | null;
  isCompleted: boolean;
  locked: boolean;
  onRead: () => void;
}) {
  if (locked) {
    return (
      <div className="flex items-center gap-3 p-4 rounded-xl border bg-muted/30 border-border/30 opacity-60">
        <Lock className="w-4 h-4 text-muted-foreground shrink-0" />
        <div className="flex-1">
          <h3 className="font-medium text-muted-foreground">{title}</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Conclua os capítulos para abrir</p>
        </div>
      </div>
    );
  }
  return (
    <div className={cn(
      "p-5 rounded-xl border space-y-4",
      isCompleted ? "bg-accent/10 border-accent/35" : "bg-card border-[hsl(var(--al-earth)/0.3)]"
    )}>
      <div className="flex items-start gap-2">
        {isCompleted ? (
          <CheckCircle2 className="w-5 h-5 text-accent mt-0.5 shrink-0" />
        ) : (
          <Sparkles className="w-5 h-5 text-[hsl(var(--al-earth))] mt-0.5 shrink-0" />
        )}
        <div>
          <h3 className={cn("font-serif text-lg font-medium", isCompleted ? "text-muted-foreground" : "text-foreground")}>
            {title}
          </h3>
          {verseReference && <p className="text-xs text-muted-foreground mt-0.5">{verseReference}</p>}
        </div>
      </div>
      <div className="flex flex-col gap-2 pl-7">
        <Button
          type="button"
          variant={isCompleted ? "outline" : "default"}
          size="sm"
          className={cn("member-read-cta w-full", !isCompleted && "bg-[hsl(var(--al-earth))] text-white hover:bg-[hsl(var(--al-earth-2))]")}
          onClick={onRead}
        >
          <BookOpen className="w-4 h-4 mr-2" />
          {isCompleted ? "Reler" : "Ler encerramento"}
        </Button>
        {isCompleted && (
          <Link to="/membros/app/conclusao" className="block">
            <Button type="button" variant="ghost" size="sm" className="w-full">
              Ver minha conclusão e certificado
            </Button>
          </Link>
        )}
      </div>
    </div>
  );
}

// Activity Card Component
function ExerciseBlock({
  questions,
  moduleSlug,
  isCompleted,
}: {
  questions: string[];
  moduleSlug: string;
  isCompleted?: boolean;
}) {
  return (
    <div className={cn(
      "p-5 rounded-xl border space-y-3",
      isCompleted
        ? "bg-accent/10 border-accent/35"
        : "bg-gradient-to-br from-accent/10 to-accent/5 border-accent/35"
    )}>
      <ol className="space-y-1.5 text-sm text-muted-foreground list-decimal pl-5">
        {questions.map((question) => (
          <li key={question}>{question}</li>
        ))}
      </ol>
      <Link to={`/membros/app/caderno?exercicio=${moduleSlug}`} className="block">
        <Button
          variant={isCompleted ? "outline" : "default"}
          className={cn("member-read-cta w-full", !isCompleted && "bg-accent hover:bg-accent")}
        >
          {isCompleted ? <CheckCircle2 className="w-4 h-4 mr-2" /> : <PenLine className="w-4 h-4 mr-2" />}
          {isCompleted ? "Ver no Caderno" : "Fazer no Caderno"}
        </Button>
      </Link>
      <p className="text-xs text-muted-foreground text-center">
        O que você escrever fica guardado no seu Caderno.
      </p>
    </div>
  );
}

// Linha de capítulo (Confissões de Fé)
function ChapterRow({
  number,
  title,
  subtitle,
  done,
  current,
  locked,
  onOpen,
}: {
  number: number;
  title: string;
  subtitle: string;
  done: boolean;
  current: boolean;
  locked: boolean;
  onOpen: () => void;
}) {
  if (locked) {
    return (
      <div className="flex items-center gap-3 p-4 rounded-xl border bg-muted/30 border-border/30 opacity-60">
        <div className="w-10 h-10 rounded-lg bg-muted text-muted-foreground flex items-center justify-center text-sm font-semibold">
          {number}
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h3 className="font-medium text-muted-foreground">Capítulo {number} · {title}</h3>
            <Lock className="w-3.5 h-3.5 text-muted-foreground" />
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">Conclua o capítulo anterior para abrir</p>
        </div>
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "w-full flex items-center gap-3 p-4 rounded-xl border text-left transition-colors",
        done
          ? "bg-accent/10 border-accent/35"
          : current
            ? "bg-gradient-to-br from-primary/5 to-accent/5 border-primary/30"
            : "bg-card border-border/50 hover:border-primary/30"
      )}
    >
      <div className={cn(
        "w-10 h-10 rounded-lg flex items-center justify-center text-sm font-semibold",
        done ? "bg-accent/15 text-accent" : "bg-primary/10 text-primary"
      )}>
        {done ? <CheckCircle2 className="w-5 h-5" /> : number}
      </div>
      <div className="flex-1">
        <h3 className={cn("font-medium", done ? "text-muted-foreground" : "text-foreground")}>
          Capítulo {number} · {title}
        </h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          {done ? "Concluído" : current ? `Você está aqui · ${subtitle}` : subtitle}
        </p>
      </div>
      <ChevronRight className="w-5 h-5 text-muted-foreground" />
    </button>
  );
}
