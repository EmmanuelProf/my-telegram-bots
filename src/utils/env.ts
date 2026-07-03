import { EnvSchema, type RuntimeConfig } from "../domain/valueObjects";

export interface Env extends RuntimeConfig {
  DB: D1Database;
}

export function getConfig(env: Env): RuntimeConfig {
  return EnvSchema.parse(env);
}
