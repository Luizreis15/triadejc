import { useQuery } from "@tanstack/react-query";
import { loadResume, resolveResume } from "@/lib/readingPlace";
import { isRetiredModule, isVisibleCard } from "@/lib/novaEstrutura";
import { useAuth } from "./useAuth";

export function useReadingResume() {
  const { user } = useAuth();

  const query = useQuery({
    queryKey: ["reading-resume", user?.id],
    enabled: !!user?.id,
    queryFn: () => resolveResume(user!.id),
    initialData: () => (user?.id ? loadResume(user.id) : null),
  });

  const resume = query.data ?? null;
  // Leitura que saiu da tela (Momento Selá, módulo retirado) não vira "onde parei" nem lembrete.
  if (resume && (isRetiredModule(resume.moduleSlug) || !isVisibleCard({ title: resume.cardTitle }))) return null;
  return resume;
}
