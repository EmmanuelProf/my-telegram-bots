export function nowIso(): string {
  return new Date().toISOString();
}

export function unixSecondsToIso(value?: number): string {
  return new Date((value ?? Math.floor(Date.now() / 1000)) * 1000).toISOString();
}
