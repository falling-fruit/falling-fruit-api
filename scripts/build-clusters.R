readRenviron(".env")
DATABASE_URL <- Sys.getenv("DATABASE_URL")

MAX_GRID_ZOOM <- 14L
DB_driver <- RPostgres::Postgres()
Table_name <- "clusters"
Created_at <- structure(Sys.time(), tzone = "UTC")

# ---- Get locations ----

pattern <- "^postgres(?:ql)?://(?:([^:@]+)(?::([^@]*))?@)?([^:/?]+)(?::([0-9]+))?(?:/([^?]*))?"
m <- regmatches(DATABASE_URL, regexec(pattern, DATABASE_URL))[[1]]
connection <- list(
  user = URLdecode(m[2]),
  password = URLdecode(m[3]),
  host = m[4],
  port = as.integer(m[5]),
  dbname = m[6]
)

db <- DBI::dbConnect(
  DB_driver,
  user = connection$user,
  password = connection$password,
  host = connection$host,
  port = connection$port,
  dbname = connection$dbname
)
sql <- "SELECT lng, lat, muni, type_ids FROM locations WHERE NOT hidden;"
locations <- data.table::as.data.table(DBI::dbGetQuery(db, sql))

# ---- Expand type ids ----

types <- strsplit(substring(locations$type_ids, 2, nchar(locations$type_ids) - 1), ",")
locations[, type_ids := NULL]
locations <- locations[rep(1:nrow(locations), sapply(types, length))]
locations[, type_id := as.integer(unlist(types))]
# FIXME: few types_ids contain NULL
locations <- locations[!is.na(type_id)]

# ---- Assign to grid cells ----

# FIXME: Convert longitudes to the range [-180, 180]
locations[, lng := ifelse(lng > 180, lng - 360, lng)]
locations[, lng := ifelse(lng < -180, lng + 360, lng)]
# Add Web Mercator coordinates
locations[, c("x", "y") := as.data.frame(fruitr::lnglat_to_xy(cbind(lng, lat)))]

# Add Web Mercator grid cell indices
locations[, c("xi", "yi", "zoom") := as.data.frame(fruitr::xy_to_gridcells(cbind(x, y), zoom = MAX_GRID_ZOOM))]

# ---- Compute clusters ----

# Build leaf nodes
clusters <- locations[, .(x = mean(x), y = mean(y), count = .N), by = .(xi, yi, type_id, muni, zoom)]

# Compute geohashes
clusters[, geohash := fruitr::gridcells_to_geohashes(cbind(xi, yi, zoom))]

# Expand geohashes
geohashes <- clusters[, fruitr::expand_geohashes(geohash)]
clusters <- clusters[rep(1:.N, nchar(geohash) / 2)]
clusters[, geohash := geohashes]

# Build parent nodes
clusters <- clusters[, .(x = weighted.mean(x, count), y = weighted.mean(y, count), count = sum(count)), by = .(geohash, type_id, muni)]

# Convert Web Mercator to WGS84
# clusters[, c("lng", "lat") := as.data.frame(fruitr::xy_to_lnglat(cbind(x, y)))]
# clusters[, c("x", "y") := NULL]

# Calculate zoom from geohash
clusters[, zoom := fruitr::geohashes_to_zoom(geohash)]

# Add id
clusters[, id := 1:.N]

# Add timestamps
clusters[, c("created_at", "updated_at") := Created_at]

# ---- Write clusters ----

field_types <- c(
  id = "serial primary key",
  geohash = "text not null",
  type_id = "integer not null",
  muni = "boolean not null",
  x = "real not null",
  y = "real not null",
  # lng = "real not null",
  # lat = "real not null",
  count = "integer not null",
  zoom = "integer not null",
  created_at = "timestamp not null default now()",
  updated_at = "timestamp not null default now()"
)
DBI::dbWriteTable(db, Table_name, clusters, row.names = FALSE, overwrite = TRUE, field.types = field_types)
DBI::dbExecute(db, paste0("ALTER SEQUENCE ", Table_name, "_id_seq RESTART WITH ", nrow(clusters) + 1))
DBI::dbExecute(db, paste0("CREATE INDEX index_", Table_name, "_on_geohash ON ", Table_name, "(geohash)"))
DBI::dbExecute(db, paste0("CREATE INDEX index_", Table_name, "_on_muni_zoom_type_id ON ", Table_name, "(muni, zoom, type_id)"))
DBI::dbExecute(db, paste0("CREATE INDEX index_", Table_name, "_on_x ON ", Table_name, "(x)"))
DBI::dbExecute(db, paste0("CREATE INDEX index_", Table_name, "_on_y ON ", Table_name, "(y)"))
DBI::dbExecute(db, paste0("ALTER TABLE ", Table_name, " ADD CONSTRAINT unique_clusters_on_geohash_muni_type_id UNIQUE (geohash, muni, type_id)"))
if (!is.na(connection$user)) {
  DBI::dbExecute(db, paste("ALTER TABLE", Table_name, "OWNER TO", connection$user))
}
DBI::dbDisconnect(db)
