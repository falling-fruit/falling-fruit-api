-- migrate:up
update locations
set muni = false
where muni is null;
alter table locations
alter column muni set not null;

-- migrate:down
alter table locations
alter column muni drop not null;

