-- CONSULTA, SÓ LEITURA: não muda nada no banco. (29/12)
-- Rode no SQL Editor do Supabase da Jordana e copie a única célula do resultado para o Claude.
-- Traz: as referências dos versículos de Confissões de Fé, onde está o texto "Você continua"
-- e se o script ajustes-jordana-28-12.sql já foi rodado.

SELECT concat_ws(E'\n\n',
  '== VERSICULOS ==',
  (SELECT string_agg(format('%s | %s | %s | %s',
            d.day_number, d.title,
            coalesce(nullif(btrim(d.verse_reference), ''), '(sem referência)'),
            CASE WHEN coalesce(btrim(d.verse_text), '') = '' THEN 'vazio' ELSE 'preenchido' END),
          E'\n' ORDER BY d.day_number)
     FROM public.module_days d JOIN public.modules m ON m.id = d.module_id
    WHERE m.slug = 'confissoes-de-fe'),
  '== VOCE CONTINUA (dias) ==',
  (SELECT string_agg(format('dia %s | %s | %s',
            d.day_number, f.campo,
            left(substring(f.texto from position('Você continua' in f.texto)), 2500)),
          E'\n---\n' ORDER BY d.day_number)
     FROM public.module_days d JOIN public.modules m ON m.id = d.module_id
     CROSS JOIN LATERAL (VALUES ('message_text', d.message_text), ('confession_text', d.confession_text)) AS f(campo, texto)
    WHERE m.slug = 'confissoes-de-fe' AND f.texto ILIKE '%Você continua%'),
  '== VOCE CONTINUA (cards) ==',
  (SELECT string_agg(format('card %s | %s | %s',
            c.order_index, c.title,
            left(substring(c.content_md from position('Você continua' in c.content_md)), 2500)),
          E'\n---\n' ORDER BY c.order_index)
     FROM public.module_cards c JOIN public.modules m ON m.id = c.module_id
    WHERE m.slug = 'confissoes-de-fe' AND c.content_md ILIKE '%Você continua%'),
  '== SCRIPT DE 28/12 JA RODOU? ==',
  CASE WHEN to_regclass('public._backup_module_cards_20261229') IS NULL
       THEN 'não (sem cópia de segurança de 29/12)' ELSE 'sim (cópia de segurança de 29/12 existe)' END
) AS resultado;
