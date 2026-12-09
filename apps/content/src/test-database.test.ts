import assert from "node:assert/strict";
import { test } from "node:test";
import { testDatabaseHost, testDatabasePort, testDatabaseUrl } from "./test-database";

test("content tests read the database host and port from env and default to CI", () => {
  const previous = {
    host: process.env.SNICOL_TEST_DB_HOST,
    port: process.env.SNICOL_TEST_DB_PORT,
    pgHost: process.env.PGHOST,
    pgPort: process.env.PGPORT,
  };
  delete process.env.SNICOL_TEST_DB_HOST;
  delete process.env.SNICOL_TEST_DB_PORT;
  delete process.env.PGHOST;
  delete process.env.PGPORT;
  try {
    assert.equal(testDatabaseHost(), "127.0.0.1");
    assert.equal(testDatabasePort(), "5432");
    assert.equal(
      testDatabaseUrl("payload_blog_hooks", "payload:payload_local_test"),
      "postgresql://payload:payload_local_test@127.0.0.1:5432/payload_blog_hooks",
    );
    process.env.PGHOST = "localhost";
    process.env.PGPORT = "54329";
    assert.equal(testDatabaseUrl("payload_test"), "postgresql://payload@localhost:54329/payload_test");
    process.env.SNICOL_TEST_DB_HOST = "127.0.0.1";
    process.env.SNICOL_TEST_DB_PORT = "5432";
    assert.equal(testDatabaseHost(), "127.0.0.1");
    assert.equal(testDatabasePort(), "5432");
    process.env.SNICOL_TEST_DB_HOST = "example.com";
    assert.throws(() => testDatabaseHost(), /refusing non-local database/);
  } finally {
    if (previous.host === undefined) delete process.env.SNICOL_TEST_DB_HOST;
    else process.env.SNICOL_TEST_DB_HOST = previous.host;
    if (previous.port === undefined) delete process.env.SNICOL_TEST_DB_PORT;
    else process.env.SNICOL_TEST_DB_PORT = previous.port;
    if (previous.pgHost === undefined) delete process.env.PGHOST;
    else process.env.PGHOST = previous.pgHost;
    if (previous.pgPort === undefined) delete process.env.PGPORT;
    else process.env.PGPORT = previous.pgPort;
  }
});
