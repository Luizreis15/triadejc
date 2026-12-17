import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, FileDown, Gift } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { SignedFileLink } from "@/components/member/SignedFileLink";
import { MemberEmptyState } from "@/components/member/MemberState";

/**
 * Planner da Presença: presente que acompanha a Jornada.
 * Não conta no progresso. Usa o PDF que já está em module_pdfs.
 */
export function usePlannerPdf() {
  return useQuery({
    queryKey: ["planner-presenca-pdf"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("module_pdfs")
        .select("id, title, file_url")
        .ilike("title", "Planner da Presen%")
        .order("order_index")
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export default function Planner() {
  const { data: pdf, isLoading } = usePlannerPdf();

  return (
    <div className="space-y-6 pb-8">
      <Link to="/membros/app" className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
        <ArrowLeft className="w-4 h-4" />
        <span className="text-sm">Voltar</span>
      </Link>

      <section className="rounded-2xl border border-[hsl(var(--al-gold)/0.45)] bg-gradient-to-br from-[hsl(var(--al-gold)/0.12)] to-[hsl(var(--al-earth)/0.06)] p-6 space-y-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[hsl(var(--al-gold)/0.18)] px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[hsl(var(--al-gold-text))]">
          <Gift className="w-3.5 h-3.5" />
          Presente para você
        </span>
        <h1 className="font-serif text-2xl font-semibold text-foreground">Planner da Presença</h1>
        <p className="text-muted-foreground leading-relaxed">
          Um companheiro para os seus dias. Use no seu ritmo, junto com a Jornada ou depois dela,
          para guardar o que Deus for falando com você.
        </p>
      </section>

      {isLoading ? (
        <Skeleton className="h-20 w-full rounded-xl" />
      ) : pdf ? (
        <SignedFileLink
          href={pdf.file_url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 p-4 bg-card rounded-xl border border-border/50 hover:border-primary/40 transition-colors"
        >
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
            <FileDown className="w-5 h-5 text-primary" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium text-foreground">Baixar o Planner em PDF</p>
            <p className="text-xs text-muted-foreground">Pode imprimir ou usar no celular</p>
          </div>
        </SignedFileLink>
      ) : (
        <MemberEmptyState
          title="Planner em preparação"
          body="O arquivo do Planner aparece aqui assim que for publicado."
        />
      )}
    </div>
  );
}
