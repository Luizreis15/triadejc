import { Link } from "react-router-dom";
import { ArrowLeft, FileDown, Gift } from "lucide-react";

/**
 * Planner Presença: presente que acompanha a Jornada.
 * Não conta no progresso. O PDF fica em public/pdfs desta versão do site,
 * então trocar o arquivo aqui não mexe no Storage nem no site antigo.
 */
const PLANNER_PDF_PATH = "/pdfs/planner-presenca-30-dias.pdf";

export default function Planner() {
  const plannerHref = new URL(PLANNER_PDF_PATH, window.location.origin).toString();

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
        <h1 className="font-serif text-2xl font-semibold text-foreground">Planner Presença</h1>
        <p className="text-muted-foreground leading-relaxed">
          Um companheiro para os seus dias. Use no seu ritmo, junto com a Jornada ou depois dela,
          para guardar o que Deus for falando com você.
        </p>
      </section>

      <a
        href={plannerHref}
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
      </a>
    </div>
  );
}
