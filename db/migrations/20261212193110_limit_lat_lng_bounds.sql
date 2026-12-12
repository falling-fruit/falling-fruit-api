-- migrate:up

-- Fix longitudes outside [-180, 180)
update locations
set lng = (mod(mod(lng::numeric + 180, 360) + 360, 360) - 180)::double precision
where lng < -180 OR lng >= 180;

-- Add check constraints for latitude and longitude bounds
alter table locations
  add constraint lat_bounds check (lat >= -85.05112 and lat <= 85.05112),
  add constraint lng_bounds check (lng >= -180 and lng < 180);

-- migrate:down
alter table locations
  drop constraint lat_bounds,
  drop constraint lng_bounds;
