
const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  "http://127.0.0.1:8000";

export interface HealthResponse {
  status: string;
  service: string;
}

export async function getBackendHealth(
  signal?: AbortSignal
): Promise<HealthResponse> {
  const response = await fetch(
    `${API_BASE_URL}/api/health`,
    {
      method: "GET",
      cache: "no-store",
      signal,
    }
  );

  if (!response.ok) {
    throw new Error(
      `Backend returned HTTP ${response.status}`
    );
  }

  return (await response.json()) as HealthResponse;
}
