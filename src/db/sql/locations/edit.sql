WITH l AS (
  UPDATE locations
  SET (
    lat,
    lng,
    type_ids,
    season_start,
    season_stop,
    access,
    description,
    unverified,
    hidden,
    updated_at,
    -- TODO: Remove once using generated column
    location
  ) = (
    ${lat},
    ${lng},
    ${type_ids},
    ${season_start},
    ${season_stop},
    ${access},
    ${description},
    ${unverified},
    ${hidden},
    NOW(),
    ST_SetSrid(ST_MakePoint(${lng}, ${lat}), 4326)
  ),
  address = CASE WHEN lat IS DISTINCT FROM ${lat} OR lng IS DISTINCT FROM ${lng} THEN NULL ELSE address END,
  city = CASE WHEN lat IS DISTINCT FROM ${lat} OR lng IS DISTINCT FROM ${lng} THEN NULL ELSE city END,
  state = CASE WHEN lat IS DISTINCT FROM ${lat} OR lng IS DISTINCT FROM ${lng} THEN NULL ELSE state END,
  country = CASE WHEN lat IS DISTINCT FROM ${lat} OR lng IS DISTINCT FROM ${lng} THEN NULL ELSE country END
  WHERE id = ${id}
  RETURNING *
)
SELECT
  l.id,
  l.lat,
  l.lng,
  l.type_ids,
  l.user_id,
  CASE WHEN l.user_id IS NULL THEN l.author ELSE u.name END AS author,
  l.import_id,
  l.season_start,
  l.season_stop,
  l.no_season,
  l.access,
  l.description,
  l.unverified,
  l.hidden,
  l.created_at,
  l.updated_at,
  l.address,
  l.city,
  l.state,
  l.country,
  l.muni,
  l.invasive
FROM l
LEFT JOIN users u
  ON l.user_id = u.id
