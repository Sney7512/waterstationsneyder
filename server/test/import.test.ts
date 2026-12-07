// The OSM importer against a real MySQL. Skipped unless TEST_DATABASE_URL is set.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import { createApp } from "../src/app.ts";
import type { Station } from "../src/osm.ts";
import type { StationSummary } from "../src/routes/stations.ts";
import { readColumns } from "../src/schema.ts";
import { importStations, textLimits } from "../src/stationImport.ts";
import { ORIGIN, resetTestDatabase, TEST_DATABASE_URL, testConfig } from "./helpers.ts";

const skip = TEST_DATABASE_URL ? false : "set TEST_DATABASE_URL to run the database tests";

const station = (osmId: number, overrides: Partial<Station> = {}): Station => ({
  osmType: "node",
  osmId,
  name: `Drinking fountain ${osmId}`,
  lat: 42.3 + (osmId % 100) / 1000,
  lng: -71.1 + (osmId % 100) / 1000,
  address: null,
  openingHours: null,
  bottleFiller: false,
  fountain: true,
  seasonal: false,
  ...overrides,
});

// Ten stations; OSM ids above 2^31 like real ones (BIGINT).
const base = Array.from({ length: 10 }, (_, i) => station(14_000_000_000 + i));
base[0] = { ...base[0], name: "Bottle filler at Jamaica Pond", lat: 42.3163, lng: -71.1213, bottleFiller: true, seasonal: true, address: "1 Pond St" };

describe("OSM import", { skip }, () => {
  let pool: Pool;
  let db: PoolConnection;
  const rows = async (sql: string) => (await db.query<RowDataPacket[]>(sql))[0];
  const activeCount = async () => Number((await rows("SELECT COUNT(*) AS n FROM location WHERE is_active"))[0].n);

  before(async () => {
    pool = await resetTestDatabase("station-tables.sql");
    db = await pool.getConnection();
  });
  after(async () => {
    db?.release();
    await pool?.end();
  });

  it("adds stations with coordinates in the right order, flags and a UTC creation time", async () => {
    const result = await importStations(db, base, { now: new Date("2030-01-31T12:00:00.789Z") });
    assert.deepEqual(result, { added: 10, changed: 0, unchanged: 0, deactivated: 0 });

    const [row] = await rows(`
      SELECT l.osm_type, l.osm_id, l.name, l.address, l.source, l.is_active,
             ST_Latitude(l.coords) AS lat, ST_Longitude(l.coords) AS lng, ST_SRID(l.coords) AS srid,
             DATE_FORMAT(l.created_at, '%Y-%m-%d %H:%i:%s') AS created,
             w.bottle_filler, w.fountain, w.seasonal
        FROM location l JOIN water_station w USING (location_id)
       ORDER BY l.osm_id LIMIT 1`);
    assert.deepEqual({ ...row }, {
      osm_type: "node", osm_id: 14_000_000_000, name: "Bottle filler at Jamaica Pond", address: "1 Pond St",
      source: "osm", is_active: 1, lat: 42.3163, lng: -71.1213, srid: 4326, created: "2030-01-31 12:00:00",
      bottle_filler: 1, fountain: 1, seasonal: 1,
    });
  });

  it("changes nothing when run again with the same data", async () => {
    assert.deepEqual(await importStations(db, base), { added: 0, changed: 0, unchanged: 10, deactivated: 0 });
    assert.equal(Number((await rows("SELECT COUNT(*) AS n FROM location"))[0].n), 10);
  });

  it("updates names, positions and flags that changed in OSM", async () => {
    base[1] = { ...base[1], name: "Drinking fountain at Boston Common", lat: 42.355 };
    base[2] = { ...base[2], bottleFiller: true };
    assert.deepEqual(await importStations(db, base), { added: 0, changed: 2, unchanged: 8, deactivated: 0 });
    const [moved] = await rows(`SELECT name, ST_Latitude(coords) AS lat FROM location WHERE osm_id = ${base[1].osmId}`);
    assert.deepEqual({ ...moved }, { name: "Drinking fountain at Boston Common", lat: 42.355 });
  });

  it("marks stations that left OSM inactive instead of deleting them", async () => {
    assert.deepEqual(await importStations(db, base.slice(0, 9)), { added: 0, changed: 0, unchanged: 9, deactivated: 1 });
    const [gone] = await rows(`SELECT is_active FROM location WHERE osm_id = ${base[9].osmId}`);
    assert.equal(gone.is_active, 0);
  });

  it("never turns a location back on (it may have been turned off by missing reports)", async () => {
    assert.deepEqual(await importStations(db, base), { added: 0, changed: 0, unchanged: 10, deactivated: 0 });
    assert.equal(await activeCount(), 9);
  });

  it("leaves user-submitted locations alone", async () => {
    await db.query(`INSERT INTO location (name, coords, source, is_active, created_at)
                    VALUES ('Submitted by a user', ST_GeomFromGeoJSON('{"type":"Point","coordinates":[-71.06,42.36]}'), 'user_submission', TRUE, NOW())`);
    assert.equal((await importStations(db, base.slice(0, 9))).deactivated, 0);
    const [submitted] = await rows("SELECT is_active FROM location WHERE source = 'user_submission'");
    assert.equal(submitted.is_active, 1);
  });

  it("refuses a download that looks cut off and changes nothing", async () => {
    const before = await rows("SELECT location_id, name, is_active FROM location ORDER BY location_id");
    await assert.rejects(
      importStations(db, [...base.slice(0, 3), station(999, { name: "New" })]),
      /Only 4 stations came in, but 9 are active.*nothing was changed/,
    );
    assert.deepEqual(await rows("SELECT location_id, name, is_active FROM location ORDER BY location_id"), before);
    await assert.rejects(importStations(db, []), /Only 0 stations/);
  });

  it("rolls back everything if one row fails", async () => {
    const before = await rows("SELECT COUNT(*) AS n FROM location");
    const broken = station(1000, { lat: 95 }); // MySQL rejects a latitude past the pole
    await assert.rejects(importStations(db, [...base, station(1001), broken]));
    assert.deepEqual(await rows("SELECT COUNT(*) AS n FROM location"), before);
  });

  it("cuts long text to the column's size from the team's DDL", async () => {
    const limits = textLimits(await readColumns(db));
    assert.equal(limits.name, 40); // the stand-in's VARCHAR(40)
    const long = station(2000, { name: "Bottle filler at Boston Scores Field at Salesian Heights" });
    await importStations(db, [...base, long], { limits });
    const [row] = await rows(`SELECT name FROM location WHERE osm_id = 2000`);
    assert.equal(row.name, long.name.slice(0, 40));
  });

  it("serves the active stations at /api/stations for the map", async () => {
    const res = await createApp({ db: pool, config: testConfig }).request(`${ORIGIN}/api/stations`);
    assert.equal(res.status, 200);
    const { stations } = (await res.json()) as { stations: StationSummary[] };
    // 9 active of the 10 imported, plus the long-named one; the user submission has no
    // water_station row, and the station that left OSM is inactive.
    assert.equal(stations.length, 10);
    assert.ok(!stations.some((s) => s.name === base[9].name));
    const { id, ...pond } = stations.find((s) => s.name === "Bottle filler at Jamaica Pond")!;
    assert.equal(typeof id, "number");
    assert.deepEqual(pond, {
      name: "Bottle filler at Jamaica Pond", lat: 42.3163, lng: -71.1213, bottleFiller: true, fountain: true, seasonal: true,
    });
  });
});
