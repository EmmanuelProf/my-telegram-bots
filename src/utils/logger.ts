export const logger = {
  info(message: string, meta?: Record<string, unknown>) {
    console.log(JSON.stringify({ level: "info", message, ...safeMeta(meta) }));
  },
  error(message: string, meta?: Record<string, unknown>) {
    console.error(JSON.stringify({ level: "error", message, ...safeMeta(meta) }));
  }
};

function safeMeta(meta?: Record<string, unknown>): Record<string, unknown> {
  if (!meta) return {};
  const output: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    output[key] = /token|key|secret/i.test(key) ? "[redacted]" : value;
  }
  return output;
}
