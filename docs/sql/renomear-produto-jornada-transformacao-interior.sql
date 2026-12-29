-- SUBSTITUÍDO por ajustes-jordana-28-12.sql (29/12): rode aquele, não este.
-- Renomeia o produto para "Jornada de Transformação Interior" (nome final da Jordana, dez/2026).
-- NÃO é migration: fica em docs/ para o Edu revisar e rodar à mão no SQL Editor do Supabase da Jordana.
-- O slug 'jornada_unica' continua igual de propósito: webhook da Kiwify, entitlements e links dependem dele.
-- Rode tudo de uma vez; se algo der errado, o ROLLBACK desfaz.

BEGIN;

-- 1. Nome do produto (aparece no admin e em qualquer tela que leia products.name)
UPDATE public.products
SET name = 'Jornada de Transformação Interior'
WHERE slug = 'jornada_unica' AND name = 'Jornada Única';

-- 2. Mensagem de boas-vindas do WhatsApp
UPDATE public.whatsapp_templates
SET body = replace(body, 'Jornada Única', 'Jornada de Transformação Interior'),
    updated_at = now()
WHERE key = 'welcome' AND body LIKE '%Jornada Única%';

-- 3. Textos de abertura dos módulos que citam o nome antigo
UPDATE public.module_cards
SET content_md = replace(content_md, 'Jornada Única', 'Jornada de Transformação Interior')
WHERE content_md LIKE '%Jornada Única%';

-- Conferência: tudo abaixo deve voltar 0
SELECT 'products' AS tabela, count(*) FROM public.products WHERE name = 'Jornada Única'
UNION ALL SELECT 'whatsapp_templates', count(*) FROM public.whatsapp_templates WHERE body LIKE '%Jornada Única%'
UNION ALL SELECT 'module_cards', count(*) FROM public.module_cards WHERE content_md LIKE '%Jornada Única%';

COMMIT;
