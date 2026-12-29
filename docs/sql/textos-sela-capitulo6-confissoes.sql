-- SUBSTITUÍDO por ajustes-jordana-28-12.sql (29/12): rode aquele, não este.
-- Textos da Jornada no banco: restos do Momento Selá, "Capítulo Extra" vira Capítulo 6, Confissões de Fé.
-- NÃO é migration: fica em docs/ para o Edu revisar e rodar à mão no SQL Editor do Supabase da Jordana.
-- Repete no banco o que a área de membros já esconde na tela (src/lib/novaEstrutura.ts).
-- Pode rodar mais de uma vez. Guarda uma cópia antes de trocar. Se algo der errado, o ROLLBACK desfaz.
-- Os cards do Momento Selá (section = 'selah') NÃO são apagados: continuam guardados e escondidos na tela.

BEGIN;

-- 0. Cópias de segurança (fechadas para a API: RLS ligado, sem política)
CREATE TABLE IF NOT EXISTS public._backup_module_cards_20261219 AS SELECT * FROM public.module_cards;
ALTER TABLE public._backup_module_cards_20261219 ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS public._backup_module_days_20261219 AS SELECT * FROM public.module_days;
ALTER TABLE public._backup_module_days_20261219 ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS public._backup_modules_20261219 AS SELECT * FROM public.modules;
ALTER TABLE public._backup_modules_20261219 ENABLE ROW LEVEL SECURITY;

-- 1. Introdução do Cadeias Invisíveis: sai o item "Momento Selá" da lista de capítulos (título e a frase
--    "Uma pausa intencional para revisar sua jornada...", que fica logo abaixo dele).
UPDATE public.module_cards c
SET content_md = regexp_replace(
  c.content_md,
  '\*\*Momento Sel[áa][^\n]*\*\*\n+Uma pausa intencional[^\n]*\n+',
  '',
  'g')
FROM public.modules m
WHERE m.id = c.module_id AND m.slug = 'cadeias-invisiveis'
  AND c.section <> 'selah'
  AND c.content_md ~ '\*\*Momento Sel[áa][^\n]*\*\*\n+Uma pausa intencional';

-- 2. Encerramento do Cadeias Invisíveis: sai a linha "Você fez uma pausa para integrar" (era o Selá).
UPDATE public.module_cards c
SET content_md = regexp_replace(c.content_md, '\n?[^\n]*fez uma pausa para integrar[^\n]*', '', 'g')
FROM public.modules m
WHERE m.id = c.module_id AND m.slug = 'cadeias-invisiveis'
  AND c.section <> 'selah'
  AND c.content_md ILIKE '%fez uma pausa para integrar%';

-- 3. Qualquer outro parágrafo que ainda cite o Selá fora dos cards do Selá sai do texto
--    (a mesma regra que a tela já usa: o parágrafo inteiro sai).
UPDATE public.module_cards c
SET content_md = (
  SELECT string_agg(t.p, E'\n\n' ORDER BY t.i)
  FROM unnest(regexp_split_to_array(c.content_md, '\n{2,}')) WITH ORDINALITY AS t(p, i)
  WHERE t.p !~* '\msel[áa]\M'
)
WHERE c.section <> 'selah'
  AND c.title !~* '\msel[áa]\M'
  AND c.content_md ~* '\msel[áa]\M';

-- 4. "Capítulo Extra" passa a ser o Capítulo 6, no título e nos textos.
UPDATE public.module_cards
SET title = regexp_replace(title, '^Capítulo Extra\M', 'Capítulo 6')
WHERE title ~ '^Capítulo Extra\M';

UPDATE public.module_cards
SET content_md = replace(content_md, 'Capítulo Extra', 'Capítulo 6')
WHERE content_md LIKE '%Capítulo Extra%';

UPDATE public.module_pdfs
SET title = regexp_replace(title, '^Capítulo Extra\M', 'Capítulo 6')
WHERE title ~ '^Capítulo Extra\M';

-- 5. Confissões de Fé: descrição nova do módulo (a tela já mostra esta).
UPDATE public.modules
SET description = 'Oito capítulos para ativar sua fé e sua identidade em Cristo.'
WHERE slug = 'confissoes-de-fe'
  AND description IS DISTINCT FROM 'Oito capítulos para ativar sua fé e sua identidade em Cristo.';

-- 6. Confissões de Fé, seis lições com dois textos (dias 9, 14, 23, 25, 28 e 30 = o segundo texto de cada uma):
--    a frase solta entre aspas no fim do texto passa a ser a confissão dele.
--    Só mexe quando o dia ainda não tem confissão e o último parágrafo é só uma frase entre aspas.
UPDATE public.module_days d
SET confession_text = btrim(substring(d.message_text FROM '\n\n[[:space:]]*[“"]([^\n“”"]+)[”"][[:space:]]*$')),
    message_text = regexp_replace(d.message_text, '\n\n[[:space:]]*[“"][^\n“”"]+[”"][[:space:]]*$', '')
FROM public.modules m
WHERE m.id = d.module_id AND m.slug = 'confissoes-de-fe'
  AND d.day_number IN (9, 14, 23, 25, 28, 30)
  AND coalesce(btrim(d.confession_text), '') = ''
  AND d.message_text ~ '\n\n[[:space:]]*[“"][^\n“”"]+[”"][[:space:]]*$';

-- Conferência (é o que aparece no fim). As quatro primeiras linhas devem voltar 0.
-- A última conta quantos segundos textos de Confissões estão SEM confissão: se não for 0,
-- a frase solta não estava no formato esperado e eu ajusto à mão com o texto que você mandar.
SELECT 'Selá fora dos cards do Selá' AS item, count(*) AS total
FROM public.module_cards WHERE section <> 'selah' AND title !~* '\msel[áa]\M' AND content_md ~* '\msel[áa]\M'
UNION ALL SELECT 'Linha "pausa para integrar"', count(*) FROM public.module_cards
WHERE section <> 'selah' AND content_md ILIKE '%fez uma pausa para integrar%'
UNION ALL SELECT 'Capítulo Extra nos cards', count(*) FROM public.module_cards
WHERE title LIKE 'Capítulo Extra%' OR content_md LIKE '%Capítulo Extra%'
UNION ALL SELECT 'Descrição antiga de Confissões', count(*) FROM public.modules
WHERE slug = 'confissoes-de-fe' AND description IS DISTINCT FROM 'Oito capítulos para ativar sua fé e sua identidade em Cristo.'
UNION ALL SELECT 'Segundos textos de Confissões sem confissão', count(*)
FROM public.module_days d JOIN public.modules m ON m.id = d.module_id
WHERE m.slug = 'confissoes-de-fe' AND d.day_number IN (9, 14, 23, 25, 28, 30)
  AND coalesce(btrim(d.confession_text), '') = '';

COMMIT;
