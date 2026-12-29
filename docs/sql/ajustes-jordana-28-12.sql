-- Ajustes da Jordana (teste de 28/12): trocas de texto no banco da Jornada, num script só.
-- VERSÃO FINAL (29/12): já inclui os versículos na NVI (item 9). O item 8 ("Você continua") não precisa de banco.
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
--
-- ATENÇÃO: este banco é o mesmo do site que está no ar hoje. Os textos trocados aqui aparecem lá também
-- na hora (nome do produto, Selá, "Capítulo Extra" etc.). A prévia não depende deste script para mostrar
-- tudo certo, então o melhor momento para rodar é o mesmo em que a prévia passar a ser o site oficial.

BEGIN;

-- 0. Cópias de segurança (fechadas para a API: RLS ligado, sem política)
CREATE TABLE IF NOT EXISTS public._backup_module_cards_20261229 AS SELECT * FROM public.module_cards;
ALTER TABLE public._backup_module_cards_20261229 ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS public._backup_module_days_20261229 AS SELECT * FROM public.module_days;
ALTER TABLE public._backup_module_days_20261229 ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS public._backup_modules_20261229 AS SELECT * FROM public.modules;
ALTER TABLE public._backup_modules_20261229 ENABLE ROW LEVEL SECURITY;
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

-- 2. Exercícios (itens 3, 4 e 5): NÃO mexe na tabela exercises de propósito.
--    As perguntas novas ficam no código e as respostas novas numa chave própria de cada módulo,
--    então o que alguém já escreveu no exercício antigo (como o "Mapeando Minhas Cadeias") não se mistura
--    com as perguntas novas e o site no ar continua igual.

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
WHERE c.section <> 'selah' AND c.title !~* '\msel[áa]\M' AND c.content_md ~* '\msel[áa]\M'
  -- só quando sobra algum parágrafo: um card em que todos citam o Selá fica como está e aparece na conferência
  AND EXISTS (SELECT 1 FROM unnest(regexp_split_to_array(c.content_md, '\n{2,}')) AS t(p) WHERE t.p !~* '\msel[áa]\M');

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

-- 8. Versículos de Confissões de Fé por extenso, na NVI (item 9).
--    Copiados da NVI (Biblica, no YouVersion) e conferidos um a um em 29/12. A tela já mostra estes textos.
--    Só preenche dia com verse_text vazio e com a mesma referência daqui (o traço de intervalo pode ser – ou -).
--    O dia 16 (antiga pausa, escondido na tela) fica de fora.
UPDATE public.module_days d
SET verse_text = v.texto
FROM public.modules m,
(VALUES
  (1, 'Salmos 46:10', 'Parem de lutar e saibam que eu sou Deus! Serei exaltado entre as nações, serei exaltado na terra.'),
  (2, 'Isaías 43:19', 'Vejam, eu farei uma coisa nova! Ela está prestes a acontecer! Vocês não a percebem? Até no deserto vou abrir um caminho e riachos no ermo.'),
  (3, '1 Pedro 5:7', 'Lancem sobre ele toda a sua ansiedade, porque ele cuida de vocês.'),
  (4, '2 Coríntios 12:9', 'Ele, porém, me disse: ‘A minha graça é suficiente para você, pois o meu poder se aperfeiçoa na fraqueza’. Portanto, eu me gloriarei ainda mais alegremente nas minhas fraquezas, para que o poder de Cristo repouse em mim.'),
  (5, 'Filipenses 4:7', 'Então, a paz de Deus, que excede todo o entendimento, guardará o coração e os pensamentos de vocês em Cristo Jesus.'),
  (6, 'Romanos 15:13', 'Que o Deus da esperança os encha de toda alegria e paz por crerem nele, para que vocês transbordem na esperança e no poder do Espírito Santo.'),
  (7, '2 Coríntios 10:12', 'Não temos a pretensão de nos igualar ou de nos comparar com alguns que recomendam a si mesmos. Quando eles se medem e se comparam consigo mesmos, agem sem entendimento.'),
  (8, 'Mateus 5:14', 'Vocês são a luz do mundo. Não se pode esconder uma cidade construída sobre um monte.'),
  (9, 'Mateus 5:16', 'Da mesma forma, brilhe a luz de vocês diante dos homens, para que vejam as suas boas obras e glorifiquem a seu Pai, que está nos céus.'),
  (10, 'Ester 4:14', 'Se você ficar calada nesta hora, socorro e livramento surgirão de outra parte para os judeus, mas você e a família do seu pai serão mortos. Quem sabe se não foi para um momento como este que você chegou à posição de rainha?'),
  (11, 'Romanos 8:37', 'Mas em todas essas coisas somos mais que vencedores por meio daquele que nos amou.'),
  (12, 'Deuteronômio 31:8', 'O próprio SENHOR irá à sua frente e estará com você; ele nunca o deixará nem o abandonará. Não tenha medo! Não desanime!'),
  (13, 'João 15:16', 'Vocês não me escolheram, mas eu os escolhi e designei para que vão e deem fruto, um fruto que permaneça, a fim de que o Pai dê a vocês o que pedirem em meu nome.'),
  (14, 'Gálatas 6:9', 'Não nos cansemos de fazer o bem, pois no tempo próprio colheremos se não desistirmos.'),
  (15, 'Jeremias 31:3', 'O SENHOR lhe apareceu no passado, dizendo: ‘Eu a amei com amor eterno; com amor leal a atraí’.'),
  (17, 'Tiago 1:5', 'Se algum de vocês tem falta de sabedoria, peça-a a Deus, que a todos dá generosamente sem reprovar ninguém, e lhe será concedida.'),
  (18, 'Lamentações 3:22-23', 'Graças ao grande amor do SENHOR é que não somos consumidos, pois as suas misericórdias são inesgotáveis. Renovam-se cada manhã; grande é a sua fidelidade!'),
  (19, '2 Coríntios 5:7', 'Pois vivemos por fé, não pelo que vemos.'),
  (20, 'Provérbios 31:25', 'Reveste-se de força e dignidade; sorri diante do futuro.'),
  (21, 'Filipenses 4:6-7', 'Não andem ansiosos por coisa alguma, mas em tudo, por meio da oração e da súplica, com ação de graças, apresentem os seus pedidos a Deus. Então, a paz de Deus, que excede todo o entendimento, guardará o coração e os pensamentos de vocês em Cristo Jesus.'),
  (22, 'Tiago 1:19', 'Meus amados irmãos, tenham isto em mente: sejam todos prontos para ouvir, tardios para falar e tardios para irar-se.'),
  (23, 'Mateus 5:9', 'Bem-aventurados os pacificadores, pois serão chamados filhos de Deus.'),
  (24, 'Provérbios 15:1', 'A resposta calma desvia a fúria, mas a palavra ríspida desperta a ira.'),
  (25, 'Colossenses 3:13', 'Suportem uns aos outros e perdoem as queixas que tiverem uns contra os outros. Perdoem como o Senhor os perdoou.'),
  (26, 'Efésios 2:10', 'Porque fomos feitos por Deus, criados em Cristo Jesus, para boas obras, as quais Deus preparou previamente para que andássemos nelas.'),
  (27, 'Romanos 8:1', 'Portanto, agora já não há condenação para os que estão em Cristo Jesus.'),
  (28, '1 Coríntios 6:20', 'Foram comprados por um preço. Portanto, glorifiquem a Deus com o corpo de vocês.'),
  (29, 'Provérbios 4:23', 'Acima de tudo, guarde o seu coração, pois dele origina a vida.'),
  (30, 'Filipenses 1:6', 'Estou convencido de que aquele que começou a boa obra em vocês há de completá-la até o dia de Cristo Jesus.')
) AS v(dia, referencia, texto)
WHERE m.id = d.module_id AND m.slug = 'confissoes-de-fe'
  AND d.day_number = v.dia
  AND coalesce(btrim(d.verse_text), '') = ''
  AND lower(regexp_replace(btrim(d.verse_reference), '[‐-―]', '-', 'g')) = lower(v.referencia);

-- 9. "Você continua" (item 8): é o título do dia 30. Não muda nada no banco.
--    O dia 30 saiu do Capítulo 8 e aparece no Encerramento, depois da Reflexão final, só pelo código.
--    A frase do dia 19 ("importa como você continua") fica como está.

COMMIT;

-- Conferência (fica depois do COMMIT para o SQL Editor mostrar esta tabela): todas as linhas devem dar 0.
SELECT 'Nome antigo do produto' AS item, count(*) AS total FROM public.products WHERE name = 'Jornada Única'
UNION ALL SELECT 'Nome antigo nos textos', (SELECT count(*) FROM public.module_cards WHERE content_md LIKE '%Jornada Única%')
                                         + (SELECT count(*) FROM public.whatsapp_templates WHERE body LIKE '%Jornada Única%')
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
    AND coalesce(btrim(d.confession_text), '') = ''
UNION ALL SELECT 'Versículos de Confissões sem texto (fora o dia 16)', count(*)
  FROM public.module_days d JOIN public.modules m ON m.id = d.module_id
  WHERE m.slug = 'confissoes-de-fe' AND d.day_number <> 16
    AND coalesce(btrim(d.verse_reference), '') <> '' AND coalesce(btrim(d.verse_text), '') = '';
