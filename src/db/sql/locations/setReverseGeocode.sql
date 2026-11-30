UPDATE locations
SET address = ${address},
  city = COALESCE(city, ${city}),
  state = COALESCE(state, ${state}),
  country = COALESCE(country, ${country})
WHERE id = ${id} AND address IS NULL
