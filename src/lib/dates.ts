/** Normalize PostgreSQL/Drizzle timestamp strings to ISO 8601 for browser clients. */
export function toIso(value: string | Date | null | undefined): string | null {
  if (value == null) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString();
  let normalized = value.replace(" ", "T");
  if (/T\d{2}:\d{2}/.test(normalized)) {
    normalized = normalized.replace(/([+-]\d{2})$/, "$1:00");
  }
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function toIsoRequired(value: string | Date): string {
  return toIso(value) ?? new Date(0).toISOString();
}
