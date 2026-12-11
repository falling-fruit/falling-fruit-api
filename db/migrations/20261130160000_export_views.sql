-- migrate:up
CREATE SCHEMA IF NOT EXISTS export;

CREATE VIEW export.locations AS
SELECT
  l.id,
  array_to_string(l.type_ids, ', ') AS type_ids,
  ROUND(l.lat::numeric, 6) AS lat,
  ROUND(l.lng::numeric, 6) AS lng,
  l.unverified::text,
  l.description::text,
  (ARRAY['January', 'February', 'March', 'April', 'May', 'June', 'July',
         'August', 'September', 'October', 'November', 'December'])[l.season_start + 1] AS season_start,
  (ARRAY['January', 'February', 'March', 'April', 'May', 'June', 'July',
         'August', 'September', 'October', 'November', 'December'])[l.season_stop + 1] AS season_stop,
  l.no_season::text,
  l.author,
  l.address,
  to_char(l.created_at, 'YYYY-MM-DD HH24:MI:SS UTC') AS created_at,
  to_char(l.updated_at, 'YYYY-MM-DD HH24:MI:SS UTC') AS updated_at,
  (ARRAY['Added by owner', 'Permitted by owner', 'Public',
         'Private but overhanging', 'Private'])[l.access + 1] AS access,
  CASE
    WHEN l.import_id IS NULL THEN NULL
    ELSE 'https://fallingfruit.org/imports/' || l.import_id
  END AS import_link,
  array_to_string(l.original_ids, ', ') AS original_ids,
  l.hidden::text
FROM public.locations l
where l.address is not null
ORDER BY l.id;

CREATE VIEW export.types AS
SELECT
  t.id,
  t.parent_id,
  t.scientific_name,
  t.scientific_synonyms,
  (ARRAY['Polyphyletic', 'Kingdom', 'Phylum', 'Class', 'Order', 'Family',
         'Genus', 'Multispecies', 'Species', 'Subspecies'])[t.taxonomic_rank + 1] AS taxonomic_rank,
  t.en_name,
  t.en_synonyms,
  t.wikipedia_url AS en_wikipedia_url,
  t.ar_name,
  t.cs_name,
  t.de_name,
  t.el_name,
  t.es_name,
  t.fr_name,
  t.he_name,
  t.it_name,
  t.ja_name,
  t.nl_name,
  t.pl_name,
  t.pt_name,
  t.ru_name,
  t.sk_name,
  t.sv_name,
  t.tr_name,
  t.uk_name,
  t.vi_name,
  t.zh_hans_name,
  t.zh_hant_name,
  array_to_string(array_remove(ARRAY[
    CASE WHEN t.category_mask & 1 > 0 THEN 'forager' END,
    CASE WHEN t.category_mask & 2 > 0 THEN 'freegan' END,
    CASE WHEN t.category_mask & 4 > 0 THEN 'honeybee' END,
    CASE WHEN t.category_mask & 8 > 0 THEN 'grafter' END
  ], NULL), ', ') AS category_mask,
  t.pending::text
FROM public.types t
ORDER BY t.id;

-- migrate:down
DROP SCHEMA export CASCADE;
