-- TEST-ONLY STAND-IN. This is not the project schema.
-- The team writes the real DDL by hand. These two tables exist only so the OSM importer's tests can
-- run, and contain just the columns the importer reads and writes (listed in server/README.md).
-- The tests drop and recreate them in a database whose name ends in _test.

DROP TABLE IF EXISTS water_station;
DROP TABLE IF EXISTS location;

CREATE TABLE location (
  location_id       INT AUTO_INCREMENT PRIMARY KEY,
  osm_type          VARCHAR(10),
  osm_id            BIGINT,
  -- Short on purpose: a test checks that long names are cut to fit.
  name              VARCHAR(40) NOT NULL,
  coords            POINT NOT NULL SRID 4326,
  address           VARCHAR(255),
  opening_hours_raw VARCHAR(255),
  source            ENUM('osm', 'user_submission') NOT NULL,
  is_active         BOOLEAN NOT NULL,
  created_at        DATETIME NOT NULL
);

CREATE TABLE water_station (
  location_id   INT PRIMARY KEY,
  bottle_filler BOOLEAN NOT NULL,
  fountain      BOOLEAN NOT NULL,
  seasonal      BOOLEAN NOT NULL,
  FOREIGN KEY (location_id) REFERENCES location (location_id) ON DELETE CASCADE
);
