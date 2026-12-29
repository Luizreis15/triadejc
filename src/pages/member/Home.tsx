import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ArrowRight, Sparkles, Gift } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useEntitledCatalog } from "@/hooks/useEntitledCatalog";
import { useReadingResume } from "@/hooks/useReadingResume";
import { Button } from "@/components/ui/button";
import { ProgressBar, ModuleCard } from "@/components/member";
import { WelcomeLessonCard } from "@/components/member/WelcomeLessonCard";
import { BRAND_NAME, BRAND_TAGLINE, displayProductName } from "@/lib/brand";
import { displayCardTitle, displayModuleDescription } from "@/lib/novaEstrutura";
import { MemberEmptyState, MemberErrorState } from "@/components/member/MemberState";
import { Skeleton } from "@/components/ui/skeleton";

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.1 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 24, filter: "blur(6px)" },
  visible: { 
    opacity: 1, y: 0, filter: "blur(0px)",
    transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] as const },
  },
};

const WELCOME_HIDDEN_KEY = "jornada-ti:boas-vindas-escondida";

function readWelcomeHidden() {
  try {
    return window.localStorage.getItem(WELCOME_HIDDEN_KEY) === "1";
  } catch {
    return false;
  }
}

export default function Home() {
  const { user } = useAuth();
  const [welcomeHidden, setWelcomeHidden] = useState(readWelcomeHidden);
  const hideWelcome = () => {
    setWelcomeHidden(true);
    try {
      window.localStorage.setItem(WELCOME_HIDDEN_KEY, "1");
    } catch {
      // Sem localStorage o card só some nesta visita.
    }
  };
  const {
    catalogs,
    completedModules,
    totalModules,
    overallProgress,
    getModuleProgress,
    nextUnreadCard,
    isCardDone,
    isLoading: modulesLoading,
    isError: modulesError,
    refetch: refetchModules,
  } = useEntitledCatalog();

  const { data: profile } = useQuery({
    queryKey: ["profile", user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data, error } = await supabase.from("profiles").select("*").eq("id", user.id).single();
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  const welcomeTitle =
    catalogs.length === 1 ? `Bem-vinda à ${displayProductName(catalogs[0].product.name)}` : "Bem-vinda";
  // Com tudo concluído, o Início mostra o aviso de jornada concluída no lugar do "Continuar".
  const journeyDone = totalModules > 0 && overallProgress >= 100;
  const currentModule = catalogs.length === 1 ? catalogs[0].current : undefined;
  const resume = useReadingResume();
  const resumeOwned = resume
    ? catalogs.some((catalog) => catalog.modules.some((module) => module.slug === resume.moduleSlug))
    : false;
  const resumeModule = resumeOwned
    ? catalogs.flatMap((catalog) => catalog.modules).find((module) => module.slug === resume?.moduleSlug)
    : undefined;
  const resumeProgress = resumeModule ? getModuleProgress(resumeModule.id).progress : Math.round((resume?.scrollRatio ?? 0) * 100);
  // Leitura já concluída não é "onde parei": o cartão aponta para a próxima que falta.
  const resumeDone = Boolean(resume && resumeOwned && isCardDone(resume.cardId));
  const nextCard = resumeDone && resumeModule ? nextUnreadCard(resumeModule.id, resume?.cardId) : null;
  const resumeCardId = nextCard?.id ?? (resumeDone ? null : resume?.cardId ?? null);
  const resumeCardTitle = nextCard?.title
    ? displayCardTitle(nextCard.title)
    : resumeDone
      ? resumeModule?.title
      : displayCardTitle(resume?.cardTitle);

  if (modulesLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="aspect-video w-full rounded-2xl" />
        <Skeleton className="h-8 w-64 mx-auto" />
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
      </div>
    );
  }

  if (modulesError) {
    return (
      <MemberErrorState
        onRetry={() => {
          void refetchModules();
        }}
      />
    );
  }

  return (
    <motion.div
      className="space-y-8"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Aula de boas-vindas da Jordana: a aluna pode esconder */}
      {!welcomeHidden && (
        <motion.div variants={itemVariants}>
          <WelcomeLessonCard onDismiss={hideWelcome} />
        </motion.div>
      )}

      {/* Welcome Text */}
      <motion.section className="text-center space-y-3" variants={itemVariants}>
        <h1 className="font-serif text-2xl font-semibold text-foreground">
          {welcomeTitle}
        </h1>
        <p className="text-muted-foreground leading-relaxed">
          {profile?.name ? `${profile.name}, b` : "B"}em-vinda à {BRAND_NAME}. Um caminho de autoconhecimento
          cristão para amadurecer por dentro, no seu tempo, com Cristo como fundamento.
        </p>
        <p className="font-serif italic text-primary">{BRAND_TAGLINE}</p>
      </motion.section>

      {journeyDone ? (
        <motion.section variants={itemVariants}>
          <Link
            to="/membros/app/conclusao"
            className="al-welcome block p-5"
          >
            <span className="al-welcome-badge">
              <Sparkles className="h-3 w-3" />
              Jornada concluída
            </span>
            <h2 className="mt-3 font-serif text-xl font-semibold text-[hsl(42_36%_95%)]">
              Você chegou ao fim desta jornada
            </h2>
            <p className="mt-1 text-sm text-[hsl(216_18%_82%)]">
              Todos os módulos estão concluídos. Veja o seu fechamento e volte a qualquer capítulo quando quiser.
            </p>
            <span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[hsl(41_45%_74%)]">
              Ver meu fechamento
              <ArrowRight className="h-4 w-4" />
            </span>
          </Link>
        </motion.section>
      ) : (resumeOwned && resume) || currentModule ? (
        <motion.section variants={itemVariants}>
          <Link
            to={
              resumeOwned && resume
                ? resumeCardId
                  ? `/membros/app/modulos/${resume.moduleSlug}?ler=${resumeCardId}`
                  : `/membros/app/modulos/${resume.moduleSlug}`
                : `/membros/app/modulos/${currentModule?.slug ?? ""}`
            }
            className="member-module-card block rounded-2xl border border-primary/30 p-5"
          >
            <p className="text-[11px] uppercase tracking-[0.16em] text-primary">Continue de onde parou</p>
            <h2 className="mt-1 font-serif text-xl font-semibold text-foreground">
              {resumeOwned && resume ? resumeCardTitle : currentModule?.title}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {resumeOwned && resume ? resume.moduleTitle : "Sua próxima etapa"}
            </p>
            <div className="mt-4">
              <ProgressBar value={resumeOwned ? resumeProgress : overallProgress} size="md" />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {resumeOwned ? `${resumeProgress}% deste módulo` : `${overallProgress}% desta jornada`}
            </p>
          </Link>
        </motion.section>
      ) : null}

      {catalogs.length === 0 ? (
        <motion.section variants={itemVariants}>
          <MemberEmptyState
            title="Nenhum produto nesta conta"
            body="O acesso ainda não aparece aqui. Se você já comprou, fale com o suporte."
          />
        </motion.section>
      ) : (
        catalogs.map((catalog) => (
          <motion.section key={catalog.product.id} className="space-y-4" variants={itemVariants}>
            <div className="flex items-end justify-between gap-3">
              <h2 className="font-serif text-lg font-semibold text-foreground">
                {catalogs.length === 1 ? "Seus módulos" : displayProductName(catalog.product.name)}
              </h2>
              {catalogs.length > 1 && (
                <span className="text-sm font-serif text-primary">{catalog.percent}%</span>
              )}
            </div>
            <div className="space-y-3">
              {catalog.modules.length === 0 ? (
                <MemberEmptyState
                  title="Produto ainda sem módulos"
                  body={`${displayProductName(catalog.product.name)} já está na sua conta. O conteúdo aparece aqui quando for publicado.`}
                />
              ) : (
                catalog.modules.map((module, i) => {
                  const { progress: moduleProgress, status } = getModuleProgress(module.id);
                  return (
                    <motion.div
                      key={module.id}
                      initial={{ opacity: 0, x: -20, filter: "blur(4px)" }}
                      animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                      transition={{ delay: 0.3 + i * 0.1, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <ModuleCard
                        title={module.title}
                        subtitle={displayModuleDescription(module.slug, module.description)}
                        slug={module.slug}
                        progress={moduleProgress}
                        status={status}
                        orderIndex={module.order_index}
                        enterIndex={i}
                      />
                    </motion.div>
                  );
                })
              )}
            </div>
            {catalogs.length > 1 && catalog.current && catalog.percent < 100 && (
              <Link to={`/membros/app/modulos/${catalog.current.slug}`}>
                <Button className="w-full h-12 rounded-xl text-base font-medium gap-2">
                  Continuar {displayProductName(catalog.product.name)}
                  <ArrowRight className="w-5 h-5" />
                </Button>
              </Link>
            )}
          </motion.section>
        ))
      )}

      {/* Presente: Planner Presença. Fica fora do progresso. */}
      <motion.section variants={itemVariants}>
        <Link
          to="/membros/app/planner"
          className="flex items-center gap-4 rounded-2xl border border-[hsl(var(--al-gold)/0.45)] bg-gradient-to-br from-[hsl(var(--al-gold)/0.12)] to-[hsl(var(--al-earth)/0.06)] p-5 transition-colors hover:border-[hsl(var(--al-gold))]"
        >
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[hsl(var(--al-gold)/0.2)] text-[hsl(var(--al-gold-text))]">
            <Gift className="h-6 w-6" />
          </div>
          <div className="flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[hsl(var(--al-gold-text))]">Presente para você</p>
            <p className="font-serif text-lg font-semibold text-foreground">Planner Presença</p>
          </div>
          <ArrowRight className="h-5 w-5 text-muted-foreground" />
        </Link>
      </motion.section>

      {catalogs.length === 1 && (
        <motion.section
          className="bg-card rounded-2xl p-5 shadow-sm border border-border/50"
          variants={itemVariants}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-foreground">Sua jornada</span>
            <motion.span
              className="text-2xl font-serif font-semibold text-primary"
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: "spring", stiffness: 200, damping: 15, delay: 0.5 }}
            >
              {overallProgress}%
            </motion.span>
          </div>
          <ProgressBar value={overallProgress} size="lg" />
          <p className="text-xs text-muted-foreground mt-2">
            {completedModules} de {totalModules} módulos concluídos
          </p>
        </motion.section>
      )}

    </motion.div>
  );
}
