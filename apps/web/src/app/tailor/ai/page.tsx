"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  listTailorResumes,
  loadResumeSource,
  saveResumeSource,
  generateTailorSuggestions,
  type TailorChange,
  type TailorResumeOption,
} from "@/lib/resume-api";

import { loadResumeDraft, discardResumeDraft } from "@/lib/resume-api";

type SourceSnapshot = {
  content: string;
  version: number;
};

export default function AiTailorPage() {
  const [resumes, setResumes] = useState<TailorResumeOption[]>([]);
  const [resumeId, setResumeId] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [intensity, setIntensity] = useState("moderate");

  const [source, setSource] = useState<SourceSnapshot | null>(null);
  const [changes, setChanges] = useState<TailorChange[]>([]);
  const [accepted, setAccepted] = useState<number[]>([]);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    listTailorResumes()
      .then((items) => {
        if (!active) return;
        setResumes(
          items.filter(
            (item) => item.source_format === "tex" && !item.deletion_pending,
          ),
        );
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Could not load resumes.",
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

  async function generate() {
    if (!resumeId || jobDescription.trim().length < 30) return;

    setBusy(true);
    setError("");
    setMessage("");
    setChanges([]);
    setAccepted([]);
    setSource(null);

    try {
      const current = await loadResumeSource(resumeId);

      const draft = await loadResumeDraft(resumeId);

      if (draft.content !== null) {
        throw new Error(
          "This resume has an unfinished draft. Open the editor and save or discard that draft before AI tailoring.",
        );
      }

      const result = await generateTailorSuggestions(
        resumeId,
        jobDescription,
        current.version_number,
        intensity,
      );

      if (result.base_version !== current.version_number) {
        throw new Error("Resume changed during generation.");
      }

      setSource({
        content: current.content,
        version: current.version_number,
      });

      setChanges(result.changes);

      if (result.changes.length === 0) {
        setMessage(
          "No safe exact-match changes were generated. Try a different job description.",
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed.");
    } finally {
      setBusy(false);
    }
  }

  function toggleChange(index: number) {
    setAccepted((current) =>
      current.includes(index)
        ? current.filter((i) => i !== index)
        : [...current, index],
    );
  }

  async function saveApproved() {
    if (!source || accepted.length === 0 || busy) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      let updated = source.content;

      // Validate every accepted replacement before applying any.
      for (const index of accepted) {
        const change = changes[index];

        if (!change || updated.split(change.old_text).length !== 2) {
          throw new Error("A proposed replacement no longer matches uniquely.");
        }

        updated = updated.replace(change.old_text, change.new_text);
      }

      if (updated === source.content) {
        throw new Error("No changes were applied.");
      }

      const version = await saveResumeSource(resumeId, updated, source.version);

      setSource({ content: updated, version });
      setChanges([]);
      setAccepted([]);

      setMessage(`Tailored resume saved successfully as version ${version}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-6">
      <div>
        <Link href="/resumes" className="text-sm text-stone-500">
          ← My Resumes
        </Link>
        <h1 className="mt-3 text-2xl font-semibold">AI Resume Tailoring</h1>
        <p className="mt-2 text-sm text-stone-600">
          Generate suggestions, review each change, and save only what you
          approve.
        </p>
      </div>

      <section className="space-y-4 rounded-xl border p-5">
        <label className="block space-y-2 text-sm font-medium">
          Saved resume
          <select
            value={resumeId}
            onChange={(event) => {
              setResumeId(event.target.value);
              setChanges([]);
              setAccepted([]);
              setSource(null);
            }}
            className="w-full rounded-lg border p-3"
          >
            <option value="">Select a .tex resume</option>
            {resumes.map((resume) => (
              <option key={resume.id} value={resume.id}>
                {resume.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-2 text-sm font-medium">
          Job description
          <textarea
            value={jobDescription}
            onChange={(event) => setJobDescription(event.target.value)}
            rows={9}
            className="w-full rounded-lg border p-3 font-normal"
            placeholder="Paste the job role and requirements..."
          />
        </label>

        <label className="block space-y-2 text-sm font-medium">
          Tailoring intensity
          <select
            value={intensity}
            onChange={(event) => setIntensity(event.target.value)}
            className="w-full rounded-lg border p-3"
          >
            <option value="light">Light</option>
            <option value="moderate">Moderate</option>
            <option value="strong">Strong</option>
          </select>
        </label>

        <button
          type="button"
          disabled={busy || !resumeId || jobDescription.trim().length < 30}
          onClick={() => void generate()}
          className="rounded-lg bg-stone-900 px-5 py-3 text-sm font-medium text-white disabled:opacity-40"
        >
          {busy ? "Processing..." : "Generate suggestions"}
        </button>
      </section>

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      {message && (
        <p role="status" className="text-sm text-green-700">
          {message}
        </p>
      )}

      {changes.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">
            Review suggestions ({changes.length})
          </h2>

          {changes.map((change, index) => (
            <article
              key={index}
              className="space-y-3 rounded-xl border bg-white p-5"
            >
              <label className="flex items-center gap-3 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={accepted.includes(index)}
                  disabled={busy}
                  onChange={() => toggleChange(index)}
                />
                Accept change {index + 1}
              </label>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="min-w-0 rounded-lg bg-red-50 p-3">
                  <p className="mb-2 text-xs font-semibold">Original</p>
                  <pre className="whitespace-pre-wrap break-words text-sm">
                    {change.old_text}
                  </pre>
                </div>

                <div className="min-w-0 rounded-lg bg-green-50 p-3">
                  <p className="mb-2 text-xs font-semibold">Suggested</p>
                  <pre className="whitespace-pre-wrap break-words text-sm">
                    {change.new_text}
                  </pre>
                </div>
              </div>

              <p className="text-sm text-stone-600">{change.reason}</p>
            </article>
          ))}

          <button
            type="button"
            disabled={busy || accepted.length === 0}
            onClick={() => void saveApproved()}
            className="rounded-lg bg-stone-900 px-5 py-3 text-sm font-medium text-white disabled:opacity-40"
          >
            Save {accepted.length} approved change(s)
          </button>
        </section>
      )}
    </main>
  );
}
