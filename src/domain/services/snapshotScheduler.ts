export function parseSnapshotSchedule(value: string): number[] {
  return value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const match = /^(\d+)(m|h)$/i.exec(part);
      if (!match) throw new Error(`Invalid snapshot interval: ${part}`);
      const amount = Number(match[1]);
      return match[2]?.toLowerCase() === "h" ? amount * 60 : amount;
    });
}

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}
