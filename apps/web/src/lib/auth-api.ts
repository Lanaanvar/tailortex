const API_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

export type AuthUser = {
  id: string;
  email: string;
};

async function authRequest(
  path: string,
  options: RequestInit = {},
): Promise<Response> {
  return fetch(`${API_URL}${path}`, {
    ...options,
    credentials: "include",
    cache: "no-store",
  });
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const response = await authRequest("/api/auth/me");

  if (response.status === 401) {
    return null;
  }

  if (!response.ok) {
    throw new Error("Could not check the login session.");
  }

  return (await response.json()) as AuthUser;
}

export async function loginWithGoogle(credential: string): Promise<AuthUser> {
  const response = await authRequest("/api/auth/google", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ credential }),
  });

  if (!response.ok) {
    if (response.status === 403) {
      throw new Error("This Google account is not authorized.");
    }

    throw new Error("Google sign-in failed.");
  }

  return (await response.json()) as AuthUser;
}

export async function logout(): Promise<void> {
  const response = await authRequest("/api/auth/logout", {
    method: "POST",
  });

  if (!response.ok) {
    throw new Error("Unable to sign out.");
  }
}
