-- migrate:up
update locations
set
  address = null,
  city = null,
  state = null,
  country = null
from changes
where
  changes.location_id = locations.id and
  locations.address is not null and
  locations.lat is not null and
  locations.lng is not null and
  (
    changes.description = 'edited' and
    (
      changes.former_location is null or
      (
        st_x(changes.former_location::geometry) is distinct from locations.lng and
        st_y(changes.former_location::geometry) is distinct from locations.lat
      )
    )
  );

-- migrate:down
select 1/0;
