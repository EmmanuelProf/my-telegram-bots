import { describe, expect, it } from "vitest";
import fs from "node:fs";

describe("migration smoke", () => {
  it("contains required tables", () => {
    const sql = fs.readFileSync("migrations/0001_initial.sql", "utf8");
    for (const table of ["chats", "source_messages", "assets", "token_observations", "token_snapshots", "token_outcomes", "wallet_observations", "patterns", "jobs"]) {
      expect(sql).toContain(`CREATE TABLE IF NOT EXISTS ${table}`);
    }
  });
});
