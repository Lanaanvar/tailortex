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

export type ResumeSource = {
  resume_id: string;
  name: string;
  version_number: number;
  content: string;
};


export async function loadResumeSource(
  resumeId: string,
  version?: number
): Promise<ResumeSource> {
  const suffix =
    version === undefined ? "" : `?version=${version}`;

  const response = await fetch(
    `${API_URL}/api/resumes/${encodeURIComponent(resumeId)}/source${suffix}`,
    {
      credentials: "include",
      cache: "no-store",
    }
  );

  if (!response.ok) {
    throw new Error("Unable to load LaTeX source.");
  }

  return (await response.json()) as ResumeSource;
}

export async function saveResumeSource(
  resumeId: string,
  content: string,
  baseVersion: number
): Promise<number> {
  const response = await fetch(
    `${API_URL}/api/resumes/${encodeURIComponent(resumeId)}/versions`,
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content,
        base_version: baseVersion,
      }),
    }
  );

  if (!response.ok) {
    if (response.status === 409) {
      throw new Error(
        "Another version was saved. Reload before editing further."
      );
    }

    throw new Error("Unable to save the resume version.");
  }

  const result: { version_number: number } =
    await response.json();

  return result.version_number;
}

export type ResumeVersionRecord = {
  version_number: number;
  created_at: string;
};

export async function listResumeVersions(
  resumeId: string
): Promise<ResumeVersionRecord[]> {
  const response = await fetch(
    `${API_URL}/api/resumes/${encodeURIComponent(resumeId)}/versions`,
    {
      credentials: "include",
      cache: "no-store",
    }
  );

  if (!response.ok) {
    throw new Error("Unable to load version history.");
  }

  const result: {
    versions: ResumeVersionRecord[];
  } = await response.json();

  return result.versions;
}

export type ResumeDraft = {
  content: string | null;
  base_version: number | null;
  revision: number;
};

export async function loadResumeDraft(
  resumeId: string
): Promise<ResumeDraft> {
  const response = await fetch(
    `${API_URL}/api/resumes/${encodeURIComponent(resumeId)}/draft`,
    { credentials: "include", cache: "no-store" }
  );

  if (!response.ok) {
    throw new Error("Unable to check for a saved draft.");
  }

  return response.json() as Promise<ResumeDraft>;
}

export async function saveResumeDraft(
  resumeId: string,
  content: string,
  baseVersion: number,
  expectedRevision: number
): Promise<number> {
  const response = await fetch(
    `${API_URL}/api/resumes/${encodeURIComponent(resumeId)}/draft`,
    {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content,
        base_version: baseVersion,
        expected_revision: expectedRevision,
      }),
    }
  );

  if (!response.ok) {
    throw new Error(
      response.status === 409
        ? "Draft conflict. Reload before continuing."
        : "Draft autosave failed."
    );
  }

  const result: { revision: number } = await response.json();
  return result.revision;
}

export async function discardResumeDraft(
  resumeId: string
): Promise<void> {
  const response = await fetch(
    `${API_URL}/api/resumes/${encodeURIComponent(resumeId)}/draft`,
    {
      method: "DELETE",
      credentials: "include",
    }
  );

  if (!response.ok) {
    throw new Error("Unable to discard the draft.");
  }
}

export type TailorChange = {
  old_text: string;
  new_text: string;
  reason: string;
};

export type TailorResult = {
  base_version: number;
  changes: TailorChange[];
};

export type TailorResumeOption = {
  id: string;
  name: string;
  source_format: string;
  deletion_pending: boolean;
};

export async function listTailorResumes():
  Promise<TailorResumeOption[]> {
  const response = await fetch(`${API_URL}/api/resumes`, {
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Unable to load saved resumes.");
  }

  const data: unknown = await response.json();

  // Accommodate list and paginated-list API shapes.
  if (Array.isArray(data)) {
    return data as TailorResumeOption[];
  }

  if (
    data !== null &&
    typeof data === "object" &&
    "resumes" in data &&
    Array.isArray(data.resumes)
  ) {
    return data.resumes as TailorResumeOption[];
  }

  throw new Error("Unexpected resume list response.");
}

export async function generateTailorSuggestions(
  resumeId: string,
  jobDescription: string,
  baseVersion: number,
  intensity: string
): Promise<TailorResult> {
  const response = await fetch(
    `${API_URL}/api/resumes/${encodeURIComponent(resumeId)}/tailor`,
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        job_description: jobDescription,
        base_version: baseVersion,
        intensity,
      }),
    }
  );

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const detail =
      data && typeof data.detail === "string"
        ? data.detail
        : "Unable to generate tailoring suggestions.";

    throw new Error(detail);
  }

  return response.json() as Promise<TailorResult>;
}
