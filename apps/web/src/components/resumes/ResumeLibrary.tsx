"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FileArchive, FileText, Upload } from "lucide-react";

import { listResumes, uploadResume, type ResumeRecord } from "@/lib/resume-api";

import { Download } from "lucide-react";
import { downloadResume } from "@/lib/resume-api";
import { Trash2 } from "lucide-react";
import { deleteResume } from "@/lib/resume-api";
import Link from "next/link";

const MAX_FILE_BYTES = 10 * 1024 * 1024;

export default function ResumeLibrary() {
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    const records = await listResumes();
    setResumes(records);
  }, []);

  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    listResumes()
      .then((records) => {
        if (active) setResumes(records);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Unable to load resumes.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) return;

    setError("");
    setMessage("");

    const extension = file.name.split(".").pop()?.toLowerCase();

    if (extension !== "tex" && extension !== "zip") {
      setError("Only .tex and .zip files are supported.");
      event.target.value = "";
      return;
    }

    if (file.size === 0 || file.size > MAX_FILE_BYTES) {
      setError("Choose a non-empty file smaller than 10 MB.");
      event.target.value = "";
      return;
    }

    setUploading(true);

    try {
      await uploadResume(file);
      await refresh();
      setMessage("Resume uploaded successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }
  async function handleDownload(resume: ResumeRecord) {
    setError("");

    try {
      await downloadResume(resume);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed.");
    }
  }
  async function handleDelete(resume: ResumeRecord) {
    const confirmed = window.confirm(
      `Permanently delete "${resume.name}" and all its stored versions?`,
    );

    if (!confirmed) return;

    setDeletingId(resume.id);
    setError("");
    setMessage("");

    try {
      await deleteResume(resume.id);
      await refresh();
      setMessage("Resume deleted successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Deletion failed.");

      // Reload to reflect any pending-deletion state.
      try {
        await refresh();
      } catch {
        // Preserve the deletion error.
      }
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-7">
      <section className="rounded-2xl border border-stone-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-stone-900">
              Your resume library
            </h2>
            <p className="mt-2 text-sm text-stone-600">
              Upload a LaTeX resume or an Overleaf ZIP project. Your original
              file is preserved.
            </p>
          </div>

          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-2 rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-stone-800 disabled:opacity-50"
          >
            <Upload className="size-4" />
            {uploading ? "Uploading..." : "Upload resume"}
          </button>

          <input
            ref={inputRef}
            type="file"
            accept=".tex,.zip"
            className="hidden"
            aria-label="Select resume file"
            onChange={(event) => void handleUpload(event)}
          />
        </div>

        <p className="mt-4 text-xs text-stone-500">
          Supported formats: .tex, .zip · Maximum file size: 10 MB
        </p>

        {error && (
          <p role="alert" className="mt-4 text-sm text-red-700">
            {error}
          </p>
        )}

        {message && (
          <p role="status" className="mt-4 text-sm text-green-700">
            {message}
          </p>
        )}
      </section>

      <section>
        <h2 className="mb-4 text-lg font-semibold text-stone-900">
          Saved resumes
        </h2>

        {loading ? (
          <p role="status" className="text-sm text-stone-500">
            Loading your resumes...
          </p>
        ) : resumes.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 p-10 text-center">
            <FileText className="mx-auto size-8 text-stone-400" />
            <p className="mt-3 font-medium">No resumes uploaded yet</p>
            <p className="mt-2 text-sm text-stone-500">
              Your uploaded resumes will appear here.
            </p>
          </div>
        ) : (
          <div className="grid gap-3">
            {resumes.map((resume) => (
              <article
                key={resume.id}
                className="flex items-center gap-4 rounded-xl border border-stone-200 bg-white p-4"
              >
                <div className="rounded-lg bg-stone-100 p-3">
                  {resume.source_format === "zip" ? (
                    <FileArchive className="size-5 text-stone-700" />
                  ) : (
                    <FileText className="size-5 text-stone-700" />
                  )}
                </div>

                
                <div className="min-w-0">
                  <h3 className="truncate font-medium text-stone-900">
                    {resume.name}
                  </h3>

                  <p className="mt-1 text-xs text-stone-500">
                    {resume.source_format.toUpperCase()} ·{" "}
                    {new Date(resume.created_at).toLocaleDateString()}
                  </p>

                  {resume.deletion_pending && (
                    <p className="mt-1 text-xs text-amber-700">
                      Deletion pending — retry to finish cleanup.
                    </p>
                  )}
                </div>


                <button
                  type="button"
                  onClick={() => void handleDownload(resume)}
                  aria-label={`Download ${resume.name}`}
                  disabled={resume.deletion_pending}
                  className="ml-auto inline-flex items-center gap-2 rounded-lg border border-stone-200 px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
                >
                  <Download className="size-4" />
                  Download
                </button>

                <button
                  type="button"
                  onClick={() => void handleDelete(resume)}
                  disabled={deletingId === resume.id}
                  aria-label={`Delete ${resume.name}`}
                  className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                >
                  <Trash2 className="size-4" />
                  {deletingId === resume.id
                    ? "Deleting..."
                    : resume.deletion_pending
                      ? "Retry deletion"
                      : "Delete"}
                </button>

                {resume.source_format === "tex" &&
                  !resume.deletion_pending && (
                    <Link
                      href={`/resumes/${encodeURIComponent(resume.id)}/edit`}
                      className="inline-flex items-center rounded-lg border border-stone-200 px-3 py-2 text-sm font-medium hover:bg-stone-50"
                    >
                      Edit
                    </Link>
                  )}

              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
