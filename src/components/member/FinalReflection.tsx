import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, PenLine } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { finalReflectionKey } from "@/lib/novaEstrutura";
import { ChapterOverlayShell } from "./ChapterOverlay";

type Props = {
  moduleSlug: string;
  moduleTitle: string;
  questions: readonly string[];
};

type Saved = { question: string; answer: string }[];

/** Reflexão final: três perguntas, uma vez, no fim do módulo. As respostas vão para o Caderno. */
export function useFinalReflection(moduleSlug: string) {
  const { user } = useAuth();
  const key = finalReflectionKey(moduleSlug);
  return useQuery({
    queryKey: ["final-reflection", user?.id, key],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notebook_entries")
        .select("id, content_md")
        .eq("user_id", user!.id)
        .eq("section", "reading_reflection")
        .eq("exercise_type", key)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function FinalReflectionOverlay({
  moduleSlug,
  moduleTitle,
  questions,
  open,
  onOpenChange,
}: Props & { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: entry } = useFinalReflection(moduleSlug);
  const [answers, setAnswers] = useState<string[]>(() => questions.map(() => ""));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let saved: Saved = [];
    try {
      const parsed: unknown = entry?.content_md ? JSON.parse(entry.content_md) : [];
      saved = Array.isArray(parsed) ? (parsed as Saved) : [];
    } catch {
      saved = [];
    }
    setAnswers(questions.map((question, i) => saved.find((item) => item.question === question)?.answer ?? saved[i]?.answer ?? ""));
  }, [entry, questions]);

  const save = async () => {
    if (!user) return;
    setSaving(true);
    const payload = JSON.stringify(questions.map((question, i) => ({ question, answer: answers[i] ?? "" })));
    try {
      const { error } = entry?.id
        ? await supabase
            .from("notebook_entries")
            .update({ content_md: payload, updated_at: new Date().toISOString() })
            .eq("id", entry.id)
        : await supabase.from("notebook_entries").insert({
            user_id: user.id,
            section: "reading_reflection",
            exercise_type: finalReflectionKey(moduleSlug),
            title: `Reflexão final · ${moduleTitle}`,
            module_slug: moduleSlug,
            content_md: payload,
          });
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ["final-reflection"] });
      void queryClient.invalidateQueries({ queryKey: ["notebook-entries"] });
      toast({ title: "Reflexão salva", description: "Ela fica guardada no seu Caderno." });
      onOpenChange(false);
    } catch {
      toast({ title: "Não foi possível salvar", description: "Tente novamente.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  // Com uma reflexão já guardada, salvar com os campos vazios apaga o que estava escrito.
  const filled = answers.some((answer) => answer.trim().length > 0);

  return (
    <ChapterOverlayShell
      open={open}
      onOpenChange={onOpenChange}
      kicker={moduleTitle}
      title="Reflexão final"
      footer={
        <Button className="member-read-cta h-12 w-full" onClick={() => void save()} disabled={saving || (!filled && !entry?.id)}>
          <CheckCircle2 className="mr-2 h-4 w-4" />
          {saving ? "Salvando..." : "Salvar no Caderno"}
        </Button>
      }
    >
      <p className="text-muted-foreground leading-relaxed">
        Antes de fechar o módulo, pare um pouco e escreva com calma. Suas respostas ficam guardadas no Caderno.
      </p>
      {questions.map((question, i) => (
        <div key={question} className="space-y-2">
          <label className="flex gap-2 font-serif text-lg font-semibold text-foreground" htmlFor={`reflexao-${i}`}>
            <PenLine className="mt-1 h-4 w-4 shrink-0 text-[hsl(var(--al-gold))]" />
            {question}
          </label>
          <Textarea
            id={`reflexao-${i}`}
            value={answers[i] ?? ""}
            onChange={(event) => setAnswers((current) => current.map((value, j) => (j === i ? event.target.value : value)))}
            placeholder="Escreva aqui..."
            className="min-h-[120px] resize-none border-border/60 bg-card"
          />
        </div>
      ))}
    </ChapterOverlayShell>
  );
}

/** A reflexão guardada tem alguma resposta escrita? (Salvar tudo vazio deixa a linha sem texto.) */
export function reflectionHasText(content?: string | null) {
  if (!content) return false;
  try {
    const parsed: unknown = JSON.parse(content);
    return Array.isArray(parsed) && parsed.some((item) => typeof item?.answer === "string" && item.answer.trim().length > 0);
  } catch {
    return content.trim().length > 0;
  }
}
