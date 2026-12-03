export type ApiError = { error?: string };

/** Read browser/Worker JSON safely with explicit response types. */
export async function readJson<T = Record<string, never>>(response: Response): Promise<T & ApiError> {
  const value: unknown = await response.json().catch(() => ({}));
  return (value && typeof value === "object" ? value : {}) as T & ApiError;
}
