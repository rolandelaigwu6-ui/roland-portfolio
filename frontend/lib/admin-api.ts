export const apiPath = "/api/v1/admin";

export class StudioError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export interface AuthState {
  stage: "verify" | "enroll" | "authenticated";
  email: string;
  csrf_token: string;
  recovery_codes?: string[];
}

export interface Page<T> {
  items: T[];
  next_offset?: number | null;
}

export async function studio<T>(path: string, options: RequestInit = {}, csrf?: string): Promise<T> {
  const headers = new Headers(options.headers);
  if (typeof options.body === "string") headers.set("Content-Type", "application/json");
  if (csrf) headers.set("X-CSRF-Token", csrf);
  const response = await fetch(apiPath + path, { ...options, headers, cache: "no-store" });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    const detail = Array.isArray(result.detail)
      ? result.detail.map((entry: { location?: string[]; message?: string }) => [entry.location?.at(-1), entry.message].filter(Boolean).join(" · ")).join(" ")
      : result.detail;
    throw new StudioError(typeof detail === "string" ? detail : "The request could not be completed.", response.status);
  }
  return response.status === 204 ? undefined as T : response.json() as Promise<T>;
}
