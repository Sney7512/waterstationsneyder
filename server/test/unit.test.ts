import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { burnPasswordCheck, hashPassword, verifyPassword } from "../src/auth/password.ts";
import { loadConfig } from "../src/config.ts";
import { connectionOptions, createDbPool } from "../src/db.ts";
import { RateLimiter } from "../src/rateLimit.ts";
import { checkTables, describeProblems, type Column } from "../src/schema.ts";

describe("passwords", () => {
  it("verifies the right password and rejects others", async () => {
    const stored = await hashPassword("correct horse battery");
    assert.match(stored, /^scrypt\$16\$8\$2\$[\w-]{22}\$[\w-]{86}$/);
    assert.ok(stored.length < 255);
    assert.equal(await verifyPassword("correct horse battery", stored), true);
    assert.equal(await verifyPassword("correct horse batterY", stored), false);
  });

  it("salts every hash", async () => {
    assert.notEqual(await hashPassword("same password"), await hashPassword("same password"));
  });

  it("rejects malformed or dangerous stored values instead of throwing", async () => {
    for (const stored of ["", "plaintext", "scrypt$16$8$2$abc", "bcrypt$1$2$3$4$5", "scrypt$40$8$1$AAAA$AAAA"]) {
      assert.equal(await verifyPassword("anything", stored), false, stored);
    }
  });

  it("treats Unicode look-alikes the same (NFKC)", async () => {
    const stored = await hashPassword("ﬁsh-and-chips"); // "ﬁ" ligature
    assert.equal(await verifyPassword("fish-and-chips", stored), true);
  });

  it("burns time for unknown accounts without throwing", async () => {
    await burnPasswordCheck("whatever");
  });
});

describe("rate limiter", () => {
  it("allows up to the limit, then blocks until the window resets", () => {
    const limiter = new RateLimiter();
    const t = 1_000_000;
    for (let i = 0; i < 3; i++) assert.equal(limiter.hit("k", 3, 60, t), true);
    assert.equal(limiter.hit("k", 3, 60, t + 1000), false);
    assert.equal(limiter.hit("other", 3, 60, t + 1000), true);
    assert.equal(limiter.hit("k", 3, 60, t + 60_000), true);
  });
});

describe("config", () => {
  it("explains a missing DATABASE_URL", () => {
    assert.throws(() => loadConfig({}), /DATABASE_URL is not set/);
    assert.throws(() => loadConfig({ DATABASE_URL: "" }), /DATABASE_URL is not set/);
  });

  it("defaults the port and origin, and treats blank values as unset", () => {
    const config = loadConfig({ DATABASE_URL: "mysql://u:p@localhost/db", DATABASE_CA_FILE: "", PORT: "" });
    assert.equal(config.port, 3000);
    assert.equal(config.publicOrigin, "http://localhost:3000");
    assert.equal(config.databaseCaFile, undefined);
    assert.equal(config.trustProxy, false);
  });

  it("rejects an origin with a path or trailing slash", () => {
    assert.throws(() => loadConfig({ DATABASE_URL: "mysql://u@localhost/db", PUBLIC_ORIGIN: "https://x.com/" }), /PUBLIC_ORIGIN/);
  });

  it("resolves the certificate path from the server folder", () => {
    const config = loadConfig({ DATABASE_URL: "mysql://u@localhost/db", DATABASE_CA_FILE: "certs/rds.pem" });
    assert.match(config.databaseCaFile!, /\/server\/certs\/rds\.pem$/);
  });
});

describe("database pool", () => {
  const rds = "mysql://u:p@db.abc123.us-east-1.rds.amazonaws.com:3306/refillmap";

  it("refuses a remote database without a certificate bundle", () => {
    assert.throws(() => createDbPool(rds), /DATABASE_CA_FILE/);
  });

  it("verifies both the certificate chain and the hostname for remote databases", () => {
    const caFile = join(mkdtempSync(join(tmpdir(), "refillmap-ca-")), "ca.pem");
    writeFileSync(caFile, "-----BEGIN CERTIFICATE-----\n-----END CERTIFICATE-----\n");
    const options = connectionOptions(rds, caFile);
    assert.deepEqual(
      { reject: (options.ssl as { rejectUnauthorized?: boolean }).rejectUnauthorized, verify: (options.ssl as { verifyIdentity?: boolean }).verifyIdentity },
      { reject: true, verify: true },
    );
    assert.equal(options.allowPublicKeyRetrieval, false);
    assert.equal(options.timezone, "Z");
  });

  it("refuses non-MySQL URLs", () => {
    assert.throws(() => createDbPool("postgres://u@localhost/db"), /mysql:\/\//);
  });
});

describe("table check", () => {
  const needed = { user: ["user_id", "email"], location: ["location_id", "name"], session: ["token_hash"] };
  const col = (table: string, column: string): Column => ({ table, column, maxLength: null });

  it("reports each table as ready, missing, misnamed or short of columns", () => {
    const columns = [col("user", "User_ID"), col("user", "email"), col("LOCATION", "location_id"), col("LOCATION", "name")];
    const checks = checkTables([...columns, col("session", "user_id")], needed);
    assert.deepEqual(checks, [
      { table: "user", status: "ok" }, // column names aren't case-sensitive in MySQL
      { table: "location", status: "wrong-case", actual: "LOCATION" },
      { table: "session", status: "missing-columns", missing: ["token_hash"] },
    ]);
    assert.deepEqual(checkTables([], { user: ["user_id"] }), [{ table: "user", status: "missing-table" }]);
  });

  it("explains why an uppercase table name is a problem", () => {
    const [problem] = describeProblems([{ table: "location", status: "wrong-case", actual: "LOCATION" }], needed);
    assert.equal(problem.message, "location: the table is named LOCATION");
    assert.match(problem.hint, /lowercase.*RDS/);
    assert.deepEqual(describeProblems([{ table: "user", status: "ok" }], needed), []);
  });
});
