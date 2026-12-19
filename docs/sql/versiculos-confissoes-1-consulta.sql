-- Versículos por extenso (NVI) em Confissões de Fé, passo 1 de 2: SÓ LEITURA, não muda nada.
-- Rode no SQL Editor do Supabase da Jordana e copie o resultado (uma célula só) para o Claude.
-- Com essas referências eu monto o passo 2, que preenche module_days.verse_text com o texto da NVI.

SELECT string_agg(
  format('%s | %s | %s | %s',
         d.day_number,
         d.title,
         coalesce(nullif(btrim(d.verse_reference), ''), '(sem referência)'),
         CASE WHEN coalesce(btrim(d.verse_text), '') = '' THEN 'vazio' ELSE 'preenchido' END),
  E'\n' ORDER BY d.day_number) AS versiculos_confissoes
FROM public.module_days d
JOIN public.modules m ON m.id = d.module_id
WHERE m.slug = 'confissoes-de-fe';
