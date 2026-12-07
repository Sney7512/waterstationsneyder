// npm run import:osm: loads Boston's water stations from OpenStreetMap into location and water_station.
//
//   npm run import:osm                 download from Overpass, then write to the database in server/.env
//   npm run import:osm -- --dry-run    download and show what would be imported (no database needed)
//   npm run import:osm -- --cached     reuse data/osm-stations.json from the last download
//
// Every download is saved to data/osm-stations.json, so the same stations can go into another
// database later (RDS after your laptop, say) without asking Overpass again.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import mysql from "mysql2/promise";
import { loadConfig, loadEnvFile, serverDir } from "../src/config.ts";
import { connectionOptions } from "../src/db.ts";
import { explainDbError } from "../src/dbErrors.ts";
import { fetchOverpass, parseStations, STATIONS_QUERY, type Station } from "../src/osm.ts";
import { checkTables, describeProblems, readColumns } from "../src/schema.ts";
import { importStations, STATION_COLUMNS, textLimits } from "../src/stationImport.ts";

const SNAPSHOT = resolve(serverDir, "data/osm-stations.json");

type Snapshot = {
  source: string;
  license: string;
  osmDataAsOf: string | null;
  downloadedAt: string;
  stations: Station[];
};

async function download(): Promise<Snapshot> {
  console.log("Downloading Boston's water stations from OpenStreetMap (takes one to three minutes)…");
  const response = await fetchOverpass(STATIONS_QUERY, { log: (message) => console.log(`  ${message}`) });
  const snapshot: Snapshot = {
    source: "OpenStreetMap via the Overpass API",
    license: "© OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright)",
    osmDataAsOf: response.osm3s?.timestamp_osm_base ?? null,
    downloadedAt: new Date().toISOString(),
    stations: parseStations(response),
  };
  mkdirSync(dirname(SNAPSHOT), { recursive: true });
  writeFileSync(SNAPSHOT, `${JSON.stringify(snapshot, null, 2)}\n`);
  console.log(`Saved ${relative(process.cwd(), SNAPSHOT)}`);
  return snapshot;
}

function readSnapshot(): Snapshot {
  try {
    return JSON.parse(readFileSync(SNAPSHOT, "utf8")) as Snapshot;
  } catch {
    throw new Error(`No saved download at ${relative(process.cwd(), SNAPSHOT)}. Run without --cached first.`);
  }
}

function summarize({ stations, osmDataAsOf }: Snapshot) {
  const count = (test: (s: Station) => boolean) => stations.filter(test).length;
  console.log(`\n${stations.length} stations (OpenStreetMap data as of ${osmDataAsOf ?? "unknown"})`);
  console.log(`  ${count((s) => s.bottleFiller)} with a bottle filler, ${count((s) => s.fountain)} drinking fountains`);
  console.log(`  ${count((s) => s.seasonal)} seasonal (shut off in winter), ${count((s) => s.openingHours !== null)} with opening hours`);
  console.log(`  e.g. ${stations.slice(0, 3).map((s) => s.name).join("; ")}\n`);
}

async function main() {
  const { values } = parseArgs({ options: { "dry-run": { type: "boolean" }, cached: { type: "boolean" } } });
  const snapshot = values.cached ? readSnapshot() : await download();
  summarize(snapshot);
  if (values["dry-run"]) {
    console.log("Dry run: the database was not touched.");
    return;
  }

  loadEnvFile();
  const config = loadConfig();
  const connection = await mysql.createConnection({
    ...connectionOptions(config.databaseUrl, config.databaseCaFile),
    connectTimeout: 10_000,
  });
  try {
    const columns = await readColumns(connection);
    const problems = describeProblems(checkTables(columns, STATION_COLUMNS), STATION_COLUMNS);
    if (problems.length) {
      for (const { message, hint } of problems) console.log(`  ✗ ${message}\n      → ${hint}`);
      console.log("\nRun the team's DDL first, then try again. Nothing was imported.");
      process.exitCode = 1;
      return;
    }

    const database = decodeURIComponent(new URL(config.databaseUrl).pathname.slice(1)) || "the database";
    const result = await importStations(connection, snapshot.stations, { limits: textLimits(columns) });
    console.log(
      `Imported into ${database}: ${result.added} added, ${result.changed} updated, ${result.unchanged} unchanged, ` +
        `${result.deactivated} marked inactive (no longer in OpenStreetMap).`,
    );
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error(`  ✗ ${explainDbError(error)}\n`);
  process.exitCode = 1;
});
