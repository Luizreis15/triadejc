import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, FileDown, Feather, Loader2, PenLine, BookHeart } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useDevotional, DevotionalDay } from "@/hooks/useDevotional";
import { useEntitledCatalog, type CatalogModule } from "@/hooks/useEntitledCatalog";
import { useProgress } from "@/hooks/useProgress";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { DevotionalTimeline } from "@/components/member/DevotionalTimeline";
import { DevotionalDayView } from "@/components/member/DevotionalDayView";
import { MemberErrorState } from "@/components/member/MemberState";
import { MarkdownContent } from "@/components/member/MarkdownPreview";
import { ChapterOverlayShell } from "@/components/member/ChapterOverlay";
import { FinalReflectionOverlay } from "@/components/member/FinalReflection";
import { finaleFor, finalReflectionKey } from "@/lib/novaEstrutura";
import { buildJornadaPdf, JORNADA_NAME, type PdfPart } from "@/lib/jornadaPdf";

/** O devocional de sete dias pertence ao Cadeias Invisíveis no banco. */
const DEVOTIONAL_SLUG = "cadeias-invisiveis";

type Entry = {
  id: string;
  section: string;
  title: string | null;
  content_md: string | null;
  exercise_id: string | null;
  exercise_type: string | null;
  module_slug: string | null;
  created_at: string;
};

type ExerciseRow = {
  id: string;
  module_slug: string;
  order_index: number;
  title: string;
  description: string | null;
  scripture_reference: string | null;
  scripture_text: string | null;
  prompt_questions: string[];
};

type ActivityCard = { id: string; module_id: string; title: string; content_md: string | null };

/** O exercício e a reflexão de um módulo, como a aluna vê no Caderno. */
type ModuleExercise = {
  module: CatalogModule;
  name: string;
  /** Linha da tabela exercises, quando o módulo tem uma. */
  exercise: ExerciseRow | null;
  instructions: string;
  scripture?: { text: string | null; reference: string | null };
  questions: string[];
  entry: Entry | null;
  answers: string[];
  /** Respostas do exercício antigo do módulo (perguntas que saíram), mostradas só para leitura. */
  previousAnswers: string[];
  activity: ActivityCard | null;
  reflectionQuestions: readonly string[];
  reflection: { question: string; answer: string }[];
};

/** Chave do exercício de cada módulo no Caderno (as perguntas novas da Jordana, dez/2026). */
const fallbackKey = (slug: string) => `exercicio:${slug}`;

function parseAnswers(content?: string | null): string[] {
  if (!content) return [];
  try {
    const parsed: unknown = JSON.parse(content);
    if (Array.isArray(parsed)) return parsed.map((value) => (typeof value === "string" ? value : ""));
  } catch {
    /* texto solto, de antes do formato em lista */
  }
  return [content];
}

function parseReflection(content: string | null | undefined, questions: readonly string[]) {
  let saved: { question: string; answer: string }[] = [];
  try {
    const parsed: unknown = content ? JSON.parse(content) : [];
    saved = Array.isArray(parsed) ? (parsed as { question: string; answer: string }[]) : [];
  } catch {
    saved = [];
  }
  return questions.map((question, i) => ({
    question,
    answer: saved.find((item) => item?.question === question)?.answer ?? saved[i]?.answer ?? "",
  }));
}

const hasText = (values: string[]) => values.some((value) => (value ?? "").trim().length > 0);

export default function Notebook() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { modules, isLoading: catalogLoading } = useEntitledCatalog();

  const [selectedDay, setSelectedDay] = useState<DevotionalDay | null>(null);
  const [editingExercise, setEditingExercise] = useState<string | null>(null);
  const [editingReflection, setEditingReflection] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const openedFromLink = useRef(false);

  const journeyModules = useMemo(
    () => modules.filter((module) => finaleFor(module.slug)).sort((a, b) => a.order_index - b.order_index),
    [modules],
  );
  const slugs = journeyModules.map((module) => module.slug);
  const moduleIds = journeyModules.map((module) => module.id);

  const {
    data: entries = [],
    isError: entriesError,
    isLoading: entriesLoading,
    refetch: refetchEntries,
  } = useQuery({
    queryKey: ["notebook-entries", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notebook_entries")
        .select("id, section, title, content_md, exercise_id, exercise_type, module_slug, created_at")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Entry[];
    },
  });

  const { data: exerciseRows = [] } = useQuery({
    queryKey: ["notebook-exercises", slugs.join(",")],
    enabled: slugs.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exercises")
        .select("id, module_slug, order_index, title, description, scripture_reference, scripture_text, prompt_questions")
        .in("module_slug", slugs)
        .order("order_index", { ascending: true });
      if (error) throw error;
      return (data ?? []).map((row) => {
        let questions: string[] = [];
        if (Array.isArray(row.prompt_questions)) questions = row.prompt_questions as string[];
        else {
          try {
            questions = JSON.parse((row.prompt_questions as string) || "[]") as string[];
          } catch {
            questions = [];
          }
        }
        return { ...row, prompt_questions: questions.filter((q) => typeof q === "string" && q.trim()) };
      }) as ExerciseRow[];
    },
  });

  const { data: activityCards = [] } = useQuery({
    queryKey: ["notebook-activity-cards", moduleIds.join(",")],
    enabled: moduleIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("module_cards")
        .select("id, module_id, title, content_md, order_index")
        .in("module_id", moduleIds)
        .eq("section", "activity")
        .order("order_index");
      if (error) throw error;
      return (data ?? []) as ActivityCard[];
    },
  });

  const { data: profile } = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("name, email").eq("id", user!.id).single();
      if (error) throw error;
      return data;
    },
  });

  const {
    devotionalDays,
    isDayCompleted,
    isDayUnlocked,
    getDayEntry,
    saveDevotional,
    completedCount: devotionalCompleted,
    totalDays: devotionalTotal,
  } = useDevotional(DEVOTIONAL_SLUG);

  const items: ModuleExercise[] = journeyModules.map((module) => {
    const finale = finaleFor(module.slug)!;
    // Um exercício por módulo: o primeiro da tabela, quando existe.
    const exercise = exerciseRows.find((row) => row.module_slug === module.slug) ?? null;
    const activity = activityCards.find((card) => card.module_id === module.id) ?? null;
    // O exercício novo fica sempre na chave própria do módulo. O que a aluna escreveu no exercício antigo
    // (linha da tabela exercises, perguntas antigas) não se mistura com as perguntas novas: aparece à parte, só para ler.
    const entry =
      entries.find((item) => item.section === "exercise" && item.exercise_type === fallbackKey(module.slug)) ?? null;
    const previousEntry = exercise
      ? entries.find((item) => item.section === "exercise" && item.exercise_id === exercise.id) ?? null
      : null;
    const reflectionEntry = entries.find(
      (item) => item.section === "reading_reflection" && item.exercise_type === finalReflectionKey(module.slug),
    );
    return {
      module,
      name: finale.exercise,
      exercise,
      // As perguntas do exercício vêm da lista da Jordana (MODULE_FINALE), não do banco: lá ainda há
      // "Aguardando conteúdo", "Pergunta placeholder" e, no Cadeias, as perguntas do Mapeando Minhas Cadeias.
      instructions: "",
      scripture: undefined,
      questions: [...finale.exerciseQuestions],
      entry,
      answers: parseAnswers(entry?.content_md),
      previousAnswers: parseAnswers(previousEntry?.content_md).filter((answer) => answer.trim()),
      activity,
      reflectionQuestions: finale.questions,
      reflection: parseReflection(reflectionEntry?.content_md, finale.questions),
    };
  });

  // ?exercicio=<slug> abre o exercício do módulo. Links antigos: ?module=<slug>&exercicio=1.
  const ready = items.length > 0 && !entriesLoading;
  useEffect(() => {
    if (openedFromLink.current || !ready) return;
    const requested = searchParams.get("exercicio");
    if (!requested) return;
    openedFromLink.current = true;
    const slug = /^\d+$/.test(requested) ? searchParams.get("module") ?? DEVOTIONAL_SLUG : requested;
    if (journeyModules.some((module) => module.slug === slug)) setEditingExercise(slug);
    const next = new URLSearchParams(searchParams);
    ["exercicio", "module", "tab", "type"].forEach((key) => next.delete(key));
    setSearchParams(next, { replace: true });
  }, [ready, journeyModules, searchParams, setSearchParams]);

  const handleSaveDevotional = async (content: string) => {
    if (!selectedDay) return;
    await saveDevotional.mutateAsync({ dayId: selectedDay.id, dayNumber: selectedDay.day_number, content });
  };

  const handleNextDay = () => {
    if (!selectedDay) return;
    const nextDay = devotionalDays.find((day) => day.day_number === selectedDay.day_number + 1);
    if (nextDay) setSelectedDay(nextDay);
  };

  const handleExport = async () => {
    const anything =
      items.some((item) => hasText(item.answers) || item.reflection.some((r) => r.answer.trim())) ||
      devotionalDays.some((day) => getDayEntry(day.id)?.content_md?.trim());
    if (!anything) {
      toast({ title: "Seu Caderno ainda está em branco", description: "Escreva um exercício ou uma reflexão e depois baixe." });
      return;
    }
    setExporting(true);
    try {
      const parts: PdfPart[] = [];
      for (const item of items) {
        parts.push({ kind: "section", label: item.module.title, title: `Exercício · ${item.name}` });
        item.questions.forEach((question, i) => parts.push({ kind: "answer", question, answer: item.answers[i] ?? "" }));
        parts.push({ kind: "section", label: item.module.title, title: "Reflexão final", newPage: false });
        item.reflection.forEach((r) => parts.push({ kind: "answer", question: r.question, answer: r.answer }));
      }
      if (devotionalDays.length > 0) {
        parts.push({ kind: "section", label: "Devocional", title: "Sete dias de Palavra e oração" });
        for (const day of devotionalDays) {
          parts.push({
            kind: "answer",
            question: `Dia ${day.day_number} · ${day.title}`,
            answer: getDayEntry(day.id)?.content_md ?? "",
          });
        }
      }
      const name = profile?.name?.trim();
      await buildJornadaPdf({
        kicker: JORNADA_NAME,
        title: "Meu Caderno",
        subtitle: name ? `O que ${name} escreveu ao longo da Jornada.` : "O que você escreveu ao longo da Jornada.",
        runningTitle: `${JORNADA_NAME} · Meu Caderno`,
        parts,
        fileName: "meu-caderno-jornada.pdf",
      });
      toast({ title: "Caderno baixado", description: "O PDF está no seu dispositivo." });
    } catch {
      toast({ title: "Não foi possível gerar o PDF", description: "Tente novamente.", variant: "destructive" });
    } finally {
      setExporting(false);
    }
  };

  if (entriesError) {
    return <MemberErrorState onRetry={() => void refetchEntries()} />;
  }

  if (selectedDay) {
    const entry = getDayEntry(selectedDay.id);
    return (
      <DevotionalDayView
        day={selectedDay}
        existingContent={entry?.content_md}
        onSave={handleSaveDevotional}
        onBack={() => setSelectedDay(null)}
        isCompleted={isDayCompleted(selectedDay.id)}
        hasNext={selectedDay.day_number < devotionalTotal}
        onNext={handleNextDay}
      />
    );
  }

  const loading = catalogLoading || entriesLoading;
  const editing = items.find((item) => item.module.slug === editingExercise);
  const reflecting = items.find((item) => item.module.slug === editingReflection);

  return (
    <div className="space-y-8">
      <section className="space-y-2">
        <h1 className="font-serif text-2xl font-semibold text-foreground">Meu Caderno</h1>
        <p className="text-muted-foreground leading-relaxed">
          Tudo o que você escreve na Jornada fica aqui: o exercício e a reflexão de cada módulo, e o devocional de sete dias.
        </p>
      </section>

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-48 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
        </div>
      ) : (
        <div className="space-y-5">
          {items.map((item) => (
            <ModuleNotebookCard
              key={item.module.id}
              item={item}
              onEditExercise={() => setEditingExercise(item.module.slug)}
              onEditReflection={() => setEditingReflection(item.module.slug)}
            />
          ))}
        </div>
      )}

      {devotionalDays.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <BookHeart className="h-5 w-5 text-primary" />
            <h2 className="font-serif text-lg font-semibold text-foreground">Devocional de 7 dias</h2>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Um dia por vez, com a Palavra, uma reflexão e uma oração. O dia seguinte abre quando você completa o anterior.
          </p>
          <DevotionalTimeline
            days={devotionalDays}
            isDayCompleted={isDayCompleted}
            isDayUnlocked={isDayUnlocked}
            onSelectDay={setSelectedDay}
            completedCount={devotionalCompleted}
            totalDays={devotionalTotal}
          />
        </section>
      )}

      <section className="rounded-2xl border border-border/60 bg-card p-5 text-center space-y-3">
        <p className="font-serif text-lg font-semibold text-foreground">Leve o seu Caderno com você</p>
        <p className="text-sm text-muted-foreground">Um PDF com tudo o que você escreveu, para guardar ou imprimir.</p>
        <Button variant="outline" className="h-12 w-full" onClick={() => void handleExport()} disabled={exporting}>
          {exporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileDown className="mr-2 h-4 w-4" />}
          {exporting ? "Gerando o PDF..." : "Baixar meu Caderno em PDF"}
        </Button>
      </section>

      {editing && (
        <ModuleExerciseOverlay
          key={editing.module.id}
          item={editing}
          open
          onOpenChange={(open) => {
            if (!open) setEditingExercise(null);
          }}
        />
      )}

      {reflecting && (
        <FinalReflectionOverlay
          moduleSlug={reflecting.module.slug}
          moduleTitle={reflecting.module.title}
          questions={reflecting.reflectionQuestions}
          open
          onOpenChange={(open) => {
            if (!open) setEditingReflection(null);
          }}
        />
      )}
    </div>
  );
}

function ModuleNotebookCard({
  item,
  onEditExercise,
  onEditReflection,
}: {
  item: ModuleExercise;
  onEditExercise: () => void;
  onEditReflection: () => void;
}) {
  const exerciseDone = hasText(item.answers);
  const reflectionDone = item.reflection.some((r) => r.answer.trim());
  return (
    <section className="rounded-2xl border border-border/60 bg-card p-5 space-y-5">
      <div>
        <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Módulo</p>
        <h2 className="font-serif text-xl font-semibold text-foreground">{item.module.title}</h2>
      </div>

      <div className="space-y-3">
        <BlockHeader icon={<PenLine className="h-4 w-4" />} label={`Exercício · ${item.name}`} done={exerciseDone} />
        {exerciseDone ? (
          <div className="space-y-3">
            {item.questions.map((question, i) =>
              (item.answers[i] ?? "").trim() ? (
                <Answer key={question} question={item.questions.length > 1 ? question : undefined} answer={item.answers[i]} />
              ) : null,
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Você ainda não escreveu este exercício.</p>
        )}
        {item.previousAnswers.length > 0 && (
          <details className="rounded-xl border border-border/60 bg-muted/30 p-3 text-sm">
            <summary className="cursor-pointer text-muted-foreground">O que você escreveu no exercício anterior</summary>
            <div className="mt-3 space-y-3">
              {item.previousAnswers.map((answer, i) => (
                <Answer key={i} answer={answer} />
              ))}
            </div>
          </details>
        )}
        <Button variant={exerciseDone ? "outline" : "default"} className="member-read-cta w-full" onClick={onEditExercise}>
          <PenLine className="mr-2 h-4 w-4" />
          {exerciseDone ? "Editar exercício" : "Escrever exercício"}
        </Button>
      </div>

      <div className="h-px bg-border/60" />

      <div className="space-y-3">
        <BlockHeader icon={<Feather className="h-4 w-4" />} label="Reflexão final" done={reflectionDone} />
        {reflectionDone ? (
          <div className="space-y-3">
            {item.reflection.map((r) => (r.answer.trim() ? <Answer key={r.question} question={r.question} answer={r.answer} /> : null))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Três perguntas para fechar o módulo, quando você chegar ao fim dele.</p>
        )}
        <Button variant="outline" className="member-read-cta w-full" onClick={onEditReflection}>
          <Feather className="mr-2 h-4 w-4" />
          {reflectionDone ? "Editar reflexão" : "Escrever reflexão"}
        </Button>
      </div>
    </section>
  );
}

function BlockHeader({ icon, label, done }: { icon: React.ReactNode; label: string; done: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2 text-primary">
        {icon}
        <h3 className="font-serif font-semibold text-foreground">{label}</h3>
      </div>
      <span
        className={cn(
          "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium",
          done ? "bg-accent/15 text-accent" : "bg-muted text-muted-foreground",
        )}
      >
        {done ? "Escrito" : "Em branco"}
      </span>
    </div>
  );
}

function Answer({ question, answer }: { question?: string; answer: string }) {
  return (
    <div className="rounded-xl bg-muted/30 p-4">
      {question && <p className="mb-1.5 text-xs font-semibold text-muted-foreground">{question}</p>}
      <p className="line-clamp-6 whitespace-pre-line text-sm leading-relaxed text-foreground">{answer}</p>
    </div>
  );
}

function ModuleExerciseOverlay({
  item,
  open,
  onOpenChange,
}: {
  item: ModuleExercise;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { isCardCompleted, markCardComplete } = useProgress(item.module.id);
  const [answers, setAnswers] = useState<string[]>(() => item.questions.map((_, i) => item.answers[i] ?? ""));
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!user) return;
    setSaving(true);
    const content = JSON.stringify(answers);
    try {
      const { error } = item.entry
        ? await supabase
            .from("notebook_entries")
            .update({ content_md: content, updated_at: new Date().toISOString() })
            .eq("id", item.entry.id)
        : await supabase.from("notebook_entries").insert({
            user_id: user.id,
            section: "exercise",
            title: `Exercício · ${item.name}`,
            content_md: content,
            module_slug: item.module.slug,
            exercise_type: fallbackKey(item.module.slug),
          });
      if (error) throw error;
      // A atividade do módulo conta como feita quando o exercício é salvo. Uma falha aqui não desfaz o que foi escrito.
      if (item.activity && !isCardCompleted(item.activity.id)) {
        await markCardComplete.mutateAsync({ cardId: item.activity.id, moduleId: item.module.id }).catch(() => undefined);
      }
      await queryClient.invalidateQueries({ queryKey: ["notebook-entries"] });
      void queryClient.invalidateQueries({ queryKey: ["exercise-entries"] });
      toast({ title: "Exercício salvo", description: "Ele fica guardado no seu Caderno." });
      onOpenChange(false);
    } catch {
      toast({
        title: "Não foi possível salvar",
        description: "O que você escreveu continua na tela. Tente de novo.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ChapterOverlayShell
      open={open}
      onOpenChange={onOpenChange}
      kicker={item.module.title}
      title={`Exercício · ${item.name}`}
      footer={
        <Button className="member-read-cta h-12 w-full" onClick={() => void save()} disabled={saving || (!item.entry && !hasText(answers))}>
          <CheckCircle2 className="mr-2 h-4 w-4" />
          {saving ? "Salvando..." : "Salvar no Caderno"}
        </Button>
      }
    >
      {item.instructions && <MarkdownContent content={item.instructions} />}
      {item.scripture?.text && (
        <blockquote className="border-l-2 border-[hsl(var(--al-gold))] pl-4 font-serif italic text-foreground/90">
          {item.scripture.text}
          {item.scripture.reference && (
            <span className="mt-1 block text-xs font-semibold not-italic uppercase tracking-wide text-muted-foreground">
              {item.scripture.reference}
            </span>
          )}
        </blockquote>
      )}
      {item.questions.map((question, i) => (
        <div key={question} className="space-y-2">
          <label className="flex gap-2 font-serif text-lg font-semibold text-foreground" htmlFor={`exercicio-${i}`}>
            <PenLine className="mt-1 h-4 w-4 shrink-0 text-[hsl(var(--al-gold))]" />
            {question}
          </label>
          <Textarea
            id={`exercicio-${i}`}
            value={answers[i] ?? ""}
            onChange={(event) => setAnswers((current) => current.map((value, j) => (j === i ? event.target.value : value)))}
            placeholder="Escreva aqui..."
            className="min-h-[160px] resize-none border-border/60 bg-card"
          />
        </div>
      ))}
    </ChapterOverlayShell>
  );
}
