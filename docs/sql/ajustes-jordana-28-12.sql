-- Ajustes da Jordana (teste de 28/12): trocas de texto no banco da Jornada, num script só.
-- NÃO é migration: fica em docs/ para o Edu revisar e rodar à mão no SQL Editor do Supabase da Jordana.
-- Junta e substitui os scripts de 19/12 (renomear-produto... e textos-sela-capitulo6-confissoes.sql):
-- quem rodar este não precisa rodar aqueles.
-- A área de membros já mostra tudo isso na tela (src/lib/novaEstrutura.ts). O script deixa o banco igual à tela.
--
-- Como rodar: cole tudo no SQL Editor e clique em Run. Pode rodar mais de uma vez.
-- 1) Antes de trocar, guarda uma cópia de cada tabela mexida (_backup_..._20261229).
-- 2) No fim mostra a conferência: todas as linhas devem dar 0. Se alguma não der, nada se perde:
--    as cópias ficam guardadas e eu ajusto à mão.
-- Se der erro no meio, nada é gravado (BEGIN/COMMIT).
-- Os cards do Momento Selá (section = 'selah') NÃO são apagados: continuam guardados e escondidos na tela.

BEGIN;

-- 0. Cópias de segurança (fechadas para a API: RLS ligado, sem política)
CREATE TABLE IF NOT EXISTS public._backup_module_cards_20261229 AS SELECT * FROM public.module_cards;
ALTER TABLE public._backup_module_cards_20261229 ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS public._backup_module_days_20261229 AS SELECT * FROM public.module_days;
ALTER TABLE public._backup_module_days_20261229 ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS public._backup_modules_20261229 AS SELECT * FROM public.modules;
ALTER TABLE public._backup_modules_20261229 ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS public._backup_exercises_20261229 AS SELECT * FROM public.exercises;
ALTER TABLE public._backup_exercises_20261229 ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS public._backup_module_pdfs_20261229 AS SELECT * FROM public.module_pdfs;
ALTER TABLE public._backup_module_pdfs_20261229 ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS public._backup_products_20261229 AS SELECT * FROM public.products;
ALTER TABLE public._backup_products_20261229 ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS public._backup_whatsapp_templates_20261229 AS SELECT * FROM public.whatsapp_templates;
ALTER TABLE public._backup_whatsapp_templates_20261229 ENABLE ROW LEVEL SECURITY;

-- 1. Nome do produto: "Jornada de Transformação Interior".
--    O slug 'jornada_unica' continua igual de propósito: webhook da Kiwify, acessos e links dependem dele.
UPDATE public.products
SET name = 'Jornada de Transformação Interior'
WHERE slug = 'jornada_unica' AND name = 'Jornada Única';

UPDATE public.whatsapp_templates
SET body = replace(body, 'Jornada Única', 'Jornada de Transformação Interior'), updated_at = now()
WHERE body LIKE '%Jornada Única%';

UPDATE public.module_cards
SET content_md = replace(content_md, 'Jornada Única', 'Jornada de Transformação Interior')
WHERE content_md LIKE '%Jornada Única%';

-- 2. Exercícios dos três módulos (itens 3, 4 e 5 da lista): nome e perguntas novas.
--    Mexe só no primeiro exercício de cada módulo, que é o que a área de membros usa.
--    O que as alunas já escreveram fica onde está (notebook_entries guarda pelo id do exercício).
WITH novo(slug, titulo, descricao, perguntas) AS (
  VALUES
  ('cadeias-invisiveis', 'Carta às Mentiras',
   'Escreva uma carta às mentiras que você tem acreditado.',
   '["Escreva uma carta às mentiras que você tem acreditado. Comece com: “Queridas mentiras, por muito tempo eu acreditei em vocês...”"]'::jsonb),
  ('confissoes-de-fe', 'Declarações de Verdade',
   'Troque as mentiras que você tem acreditado pelas verdades da Palavra.',
   '["Liste 5 mentiras que você tem acreditado sobre si mesma.", "Para cada mentira, escreva a verdade bíblica correspondente.", "Escreva uma declaração de fé combinando essas verdades: “Eu sou...”"]'::jsonb),
  ('respira-alma', 'Ritual de Soltura',
   'Entregue ao Senhor o que você não precisa mais carregar.',
   '["Liste tudo que você quer soltar: medos, mágoas, crenças, relacionamentos...", "Escreva uma oração de rendição, entregando essas coisas ao Senhor.", "Como você se sente depois de soltar?"]'::jsonb)
), alvo AS (
  SELECT DISTINCT ON (e.module_slug) e.id, n.*
  FROM public.exercises e JOIN novo n ON n.slug = e.module_slug
  ORDER BY e.module_slug, e.order_index, e.created_at
)
UPDATE public.exercises e
SET title = a.titulo, description = a.descricao, prompt_questions = a.perguntas,
    scripture_reference = NULL, scripture_text = NULL
FROM alvo a
WHERE e.id = a.id
  AND (e.title, e.prompt_questions) IS DISTINCT FROM (a.titulo, a.perguntas);

-- 3. Momento Selá (item 11): sai de todos os textos fora dos cards do próprio Selá.
-- 3a. Introdução do Cadeias: sai o item "Momento Selá" e a frase logo abaixo dele.
UPDATE public.module_cards c
SET content_md = regexp_replace(c.content_md,
  '\*\*Momento Sel[áa][^\n]*\*\*\n+Uma pausa intencional[^\n]*\n+', '', 'g')
FROM public.modules m
WHERE m.id = c.module_id AND m.slug = 'cadeias-invisiveis' AND c.section <> 'selah'
  AND c.content_md ~ '\*\*Momento Sel[áa][^\n]*\*\*\n+Uma pausa intencional';

-- 3b. Encerramento do Cadeias: sai a linha "Você fez uma pausa para integrar".
UPDATE public.module_cards
SET content_md = regexp_replace(content_md, '\n?[^\n]*pausa para integrar[^\n]*', '', 'g')
WHERE section <> 'selah' AND content_md ILIKE '%pausa para integrar%';

-- 3c. Qualquer outro parágrafo que ainda cite o Selá sai inteiro (a mesma regra da tela).
UPDATE public.module_cards c
SET content_md = (
  SELECT string_agg(t.p, E'\n\n' ORDER BY t.i)
  FROM unnest(regexp_split_to_array(c.content_md, '\n{2,}')) WITH ORDINALITY AS t(p, i)
  WHERE t.p !~* '\msel[áa]\M'
)
WHERE c.section <> 'selah' AND c.title !~* '\msel[áa]\M' AND c.content_md ~* '\msel[áa]\M';

-- 4. "Capítulo Extra" passa a ser o Capítulo 6, no título e nos textos.
UPDATE public.module_cards SET title = regexp_replace(title, '^Capítulo Extra\M', 'Capítulo 6')
WHERE title ~ '^Capítulo Extra\M';
UPDATE public.module_cards SET content_md = replace(content_md, 'Capítulo Extra', 'Capítulo 6')
WHERE content_md LIKE '%Capítulo Extra%';
UPDATE public.module_pdfs SET title = regexp_replace(title, '^Capítulo Extra\M', 'Capítulo 6')
WHERE title ~ '^Capítulo Extra\M';

-- 5. Confissões de Fé (item 12): sem "24 aulas" nem "30 dias" na abertura, descrição dos 8 capítulos.
UPDATE public.module_cards
SET content_md = regexp_replace(content_md,
  'uma jornada de (24 aulas|30 dias) de Confissões de Fé', 'uma jornada de Confissões de Fé', 'g')
WHERE content_md ~ 'uma jornada de (24 aulas|30 dias) de Confissões de Fé';

UPDATE public.modules
SET description = 'Oito capítulos para ativar sua fé e sua identidade em Cristo.'
WHERE slug = 'confissoes-de-fe'
  AND description IS DISTINCT FROM 'Oito capítulos para ativar sua fé e sua identidade em Cristo.';

-- 5b. Seis lições com dois textos (dias 9, 14, 23, 25, 28 e 30 = o segundo texto de cada uma):
--     a frase solta entre aspas no fim do texto vira a confissão dele.
UPDATE public.module_days d
SET confession_text = btrim(substring(d.message_text FROM '\n\n[[:space:]]*[“"]([^\n“”"]+)[”"][[:space:]]*$')),
    message_text = regexp_replace(d.message_text, '\n\n[[:space:]]*[“"][^\n“”"]+[”"][[:space:]]*$', '')
FROM public.modules m
WHERE m.id = d.module_id AND m.slug = 'confissoes-de-fe'
  AND d.day_number IN (9, 14, 23, 25, 28, 30)
  AND coalesce(btrim(d.confession_text), '') = ''
  AND d.message_text ~ '\n\n[[:space:]]*[“"][^\n“”"]+[”"][[:space:]]*$';

-- 6. Respira, Alma (item 13): sai da Carta da Autora o trecho de "Existe um novo conteúdo..."
--    até "...na identidade e no propósito.", esteja no mesmo parágrafo ou em vários.
UPDATE public.module_cards c
SET content_md = regexp_replace(c.content_md,
  '(^|\n)[ \t]*?Existe um novo conte[úu]do.*?na identidade e no prop[óo]sito\.?(?=\n|$)', '\1')
FROM public.modules m
WHERE m.id = c.module_id AND m.slug = 'respira-alma'
  AND c.content_md ~ 'Existe um novo conteúdo';

-- 7. Planner (item 2): nome "Planner Presença" nos títulos e nos textos.
UPDATE public.module_pdfs SET title = regexp_replace(title, 'Planner da Presença', 'Planner Presença', 'g')
WHERE title LIKE '%Planner da Presença%';
UPDATE public.module_cards SET content_md = replace(content_md, 'Planner da Presença', 'Planner Presença')
WHERE content_md LIKE '%Planner da Presença%';

-- Conferência: todas as linhas devem dar 0.
SELECT 'Nome antigo do produto' AS item, count(*) AS total FROM public.products WHERE name = 'Jornada Única'
UNION ALL SELECT 'Nome antigo nos textos', (SELECT count(*) FROM public.module_cards WHERE content_md LIKE '%Jornada Única%')
                                         + (SELECT count(*) FROM public.whatsapp_templates WHERE body LIKE '%Jornada Única%')
UNION ALL SELECT 'Exercícios com perguntas antigas', count(*) FROM (
  SELECT DISTINCT ON (module_slug) module_slug, title FROM public.exercises
  WHERE module_slug IN ('cadeias-invisiveis', 'confissoes-de-fe', 'respira-alma')
  ORDER BY module_slug, order_index, created_at) x
  WHERE x.title NOT IN ('Carta às Mentiras', 'Declarações de Verdade', 'Ritual de Soltura')
UNION ALL SELECT 'Selá fora dos cards do Selá', count(*) FROM public.module_cards
  WHERE section <> 'selah' AND title !~* '\msel[áa]\M' AND content_md ~* '\msel[áa]\M'
UNION ALL SELECT 'Linha "pausa para integrar"', count(*) FROM public.module_cards
  WHERE section <> 'selah' AND content_md ILIKE '%pausa para integrar%'
UNION ALL SELECT 'Capítulo Extra', count(*) FROM public.module_cards
  WHERE title LIKE 'Capítulo Extra%' OR content_md LIKE '%Capítulo Extra%'
UNION ALL SELECT '"24 aulas" ou "30 dias" em Confissões', count(*) FROM public.module_cards
  WHERE content_md ~ 'uma jornada de (24 aulas|30 dias) de Confissões de Fé'
UNION ALL SELECT 'Trecho cortado da Carta da Autora', count(*) FROM public.module_cards
  WHERE content_md ~ 'Existe um novo conteúdo'
UNION ALL SELECT '"Planner da Presença"', (SELECT count(*) FROM public.module_pdfs WHERE title LIKE '%Planner da Presença%')
                                        + (SELECT count(*) FROM public.module_cards WHERE content_md LIKE '%Planner da Presença%')
UNION ALL SELECT 'Segundos textos de Confissões sem confissão', count(*)
  FROM public.module_days d JOIN public.modules m ON m.id = d.module_id
  WHERE m.slug = 'confissoes-de-fe' AND d.day_number IN (9, 14, 23, 25, 28, 30)
    AND coalesce(btrim(d.confession_text), '') = '';

COMMIT;
