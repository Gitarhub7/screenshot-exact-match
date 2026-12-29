import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { generateSeedSql } from "../src/lib/seed-sql";

const target = resolve("seed.sql");
writeFileSync(target, generateSeedSql());
console.log(`Wrote ${target}`);
