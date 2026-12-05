"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import VersionHistory from "./VersionHistory";

import { loadResumeSource, saveResumeSource } from "@/lib/resume-api";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => <p>Loading editor...</p>,
});

export default function LatexEditor({ resumeId }: { resumeId: string }) {
  const [name, setName] = useState("");
  const [content, setContent] = useState("");
  const [savedContent, setSavedContent] = useState("");
  const [version, setVersion] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const editorRef = useRef<HTMLDivElement>(null);

  const dirty = content !== savedContent;

  useEffect(() => {
    let active = true;

    loadResumeSource(resumeId)
      .then((source) => {
        if (!active) return;
        setName(source.name);
        setContent(source.content);
        setSavedContent(source.content);
        setVersion(source.version_number);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Unable to load resume.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [resumeId]);

  useEffect(() => {
    function warnBeforeLeaving(event: BeforeUnloadEvent) {
      if (dirty) event.preventDefault();
    }

    window.addEventListener("beforeunload", warnBeforeLeaving);

    return () => {
      window.removeEventListener("beforeunload", warnBeforeLeaving);
    };
  }, [dirty]);

  async function handleSave() {
    if (!dirty || saving || !content.trim()) return;

    setSaving(true);
    setError("");
    setMessage("");

    const snapshot = content;

    try {
      const nextVersion = await saveResumeSource(resumeId, snapshot, version);

      setVersion(nextVersion);
      setSavedContent(snapshot);
      setMessage(`Version ${nextVersion} saved successfully.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p role="status">Loading LaTeX source...</p>;
  }

  if (!name) {
    return <p role="alert">{error || "Resume unavailable."}</p>;
  }
  async function handleRestore(restoredContent: string) {
    if (
      dirty &&
      !window.confirm("Restoring will discard your unsaved edits. Continue?")
    ) {
      return;
    }

    const nextVersion = await saveResumeSource(
      resumeId,
      restoredContent,
      version,
    );

    setContent(restoredContent);
    setSavedContent(restoredContent);
    setVersion(nextVersion);
    setMessage(`Restored as version ${nextVersion}.`);
    setError("");
  }

  return (
    <main className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/resumes"
            className="text-sm text-stone-500 hover:underline"
          >
            ← Back to My Resumes
          </Link>

          <h1 className="mt-3 text-2xl font-semibold">{name}</h1>

          <p className="mt-1 text-sm text-stone-500">
            Version {version} · {dirty ? "Unsaved changes" : "Saved"}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={!dirty || saving || !content.trim()}
          className="rounded-lg bg-stone-900 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-40"
        >
          {saving ? "Saving..." : "Save new version"}
        </button>
      </div>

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

      <div
        ref={editorRef}
        className="overflow-hidden rounded-xl border border-stone-200"
      >
        <MonacoEditor
          height="65vh"
          language="latex"
          theme="vs-light"
          value={content}
          onChange={(value) => setContent(value ?? "")}
          options={{
            minimap: { enabled: false },
            automaticLayout: true,
            fontSize: 14,
            wordWrap: "on",
            scrollBeyondLastLine: false,
          }}
        />

        <VersionHistory
          resumeId={resumeId}
          latestVersion={version}
          latestContent={savedContent}
          onRestore={handleRestore}
        />
      </div>
    </main>
  );
}
