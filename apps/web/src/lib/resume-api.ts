const API_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

export type ResumeRecord = {
  id: string;
  name: string;
  source_format: "tex" | "zip";
  created_at: string;
  deletion_pending: boolean;
};

export async function listResumes(): Promise<ResumeRecord[]> {
  const response = await fetch(`${API_URL}/api/resumes`, {
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(
      response.status === 401
        ? "Your session has expired. Please sign in again."
        : "Unable to load your resume library.",
    );
  }

  return (await response.json()) as ResumeRecord[];
}

export async function uploadResume(file: File): Promise<void> {
  const data = new FormData();
  data.append("file", file);

  const response = await fetch(`${API_URL}/api/resumes`, {
    method: "POST",
    credentials: "include",
    body: data,
  });

  if (!response.ok) {
    let message = "Unable to upload your resume.";

    try {
      const result: { detail?: string } = await response.json();

      if (result.detail) {
        message = result.detail;
      }
    } catch {
      // Preserve the fallback error message.
    }

    throw new Error(message);
  }
}
export async function downloadResume(resume: ResumeRecord): Promise<void> {
  const response = await fetch(
    `${API_URL}/api/resumes/${encodeURIComponent(resume.id)}/download`,
    {
      credentials: "include",
      cache: "no-store",
    },
  );

  if (!response.ok) {
    throw new Error("Unable to download this resume.");
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  // The server returns a generated safe filename.
  link.href = url;
  link.download = `resume-${resume.id}.${resume.source_format}`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
export async function deleteResume(resumeId: string): Promise<void> {
  const response = await fetch(
    `${API_URL}/api/resumes/${encodeURIComponent(resumeId)}`,
    {
      method: "DELETE",
      credentials: "include",
      cache: "no-store",
    },
  );

  if (!response.ok) {
    let message = "Unable to delete this resume.";

    try {
      const result: { detail?: string } = await response.json();

      if (result.detail) {
        message = result.detail;
      }
    } catch {
      // Keep the fallback message.
    }

    throw new Error(message);
  }
}
