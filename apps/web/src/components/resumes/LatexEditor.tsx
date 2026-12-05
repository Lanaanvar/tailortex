"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import VersionHistory from "./VersionHistory";

import { loadResumeSource, saveResumeSource } from "@/lib/resume-api";

import {
  loadResumeDraft,
  saveResumeDraft,
  discardResumeDraft,
} from "@/lib/resume-api";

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
  const [draftStatus, setDraftStatus] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");

  const [draftReady, setDraftReady] = useState(false);
  const [draftConflict, setDraftConflict] = useState(false);

  const draftRevision = useRef(0);
  const lastDraftContent = useRef("");
  const currentContent = useRef("");
  const autosaveRunning = useRef(false);
  const autosaveBlocked = useRef(false);
  const draftBaseVersion = useRef(1);

  useEffect(() => {
    let active = true;

    async function initialize() {
      try {
        const source = await loadResumeSource(resumeId);
        const draft = await loadResumeDraft(resumeId);

        if (!active) return;

        const canRecover =
          draft.content !== null &&
          draft.base_version === source.version_number;

        draftRevision.current = draft.revision;
        draftBaseVersion.current = source.version_number;

        setName(source.name);
        setVersion(source.version_number);
        setSavedContent(source.content);

        if (canRecover) {
          setContent(draft.content!);
          lastDraftContent.current = draft.content!;
          setDraftStatus("saved");
        } else {
          setContent(source.content);
          lastDraftContent.current = source.content;

          if (draft.content !== null) {
            setDraftConflict(true);
            autosaveBlocked.current = true;
            setError(
              "An older draft exists. It was not applied because the saved version changed.",
            );
          }
        }

        setDraftReady(true);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Unable to open resume.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void initialize();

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

  useEffect(() => {
    currentContent.current = content;
  }, [content]);

  useEffect(() => {
    if (
      !draftReady ||
      saving ||
      autosaveBlocked.current ||
      content === savedContent ||
      content === lastDraftContent.current
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      async function runAutosave() {
        if (autosaveRunning.current) return;

        autosaveRunning.current = true;

        try {
          while (
            !autosaveBlocked.current &&
            currentContent.current !== lastDraftContent.current
          ) {
            const snapshot = currentContent.current;

            setDraftStatus("saving");

            const revision = await saveResumeDraft(
              resumeId,
              snapshot,
              draftBaseVersion.current,
              draftRevision.current,
            );

            draftRevision.current = revision;
            lastDraftContent.current = snapshot;
          }

          if (!autosaveBlocked.current) {
            setDraftStatus("saved");
          }
        } catch (err) {
          autosaveBlocked.current = true;
          setDraftStatus("error");
          setError(
            err instanceof Error ? err.message : "Draft autosave failed.",
          );
        } finally {
          autosaveRunning.current = false;
        }
      }

      void runAutosave();
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [content, savedContent, draftReady, saving, resumeId]);

  
async function handleSave() {
  if (
    !dirty ||
    saving ||
    !content.trim() ||
    autosaveRunning.current ||
    draftStatus === "saving" ||
    draftStatus === "error" ||
    draftConflict
  ) {
    return;
  }

  setSaving(true);
  setError("");
  setMessage("");

  const snapshot = content;

  try {
    // 1. Create a permanent resume version.
    const nextVersion = await saveResumeSource(
      resumeId,
      snapshot,
      version
    );

    // 2. Update the editor to reflect the saved version.
    setVersion(nextVersion);
    setSavedContent(snapshot);
    setMessage(`Version ${nextVersion} saved successfully.`);

    // 3. Update autosave tracking.
    draftBaseVersion.current = nextVersion;
    lastDraftContent.current = snapshot;
    setDraftStatus("idle");

    // 4. Discard the temporary draft.
    try {
      await discardResumeDraft(resumeId);

      // Refresh revision counter for future autosaves.
      const current = await loadResumeDraft(resumeId);
      draftRevision.current = current.revision;
    } catch {
      setError(
        "Version saved, but draft cleanup could not be confirmed."
      );
    }
  } catch (err) {
    setError(
      err instanceof Error ? err.message : "Save failed."
    );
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

    draftBaseVersion.current = nextVersion;
    lastDraftContent.current = restoredContent;
    setDraftStatus("idle");

    try {
      await discardResumeDraft(resumeId);
      const current = await loadResumeDraft(resumeId);
      draftRevision.current = current.revision;
    } catch {
      setError(
        "Version saved, but draft cleanup could not be confirmed."
      );
    }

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

          <p role="status" className="mt-1 text-xs text-stone-500">
            {draftStatus === "saving" && "Saving draft..."}
            {draftStatus === "saved" && "Draft saved automatically"}
            {draftStatus === "error" && "Draft autosave failed"}
            {draftStatus === "idle" && "Draft autosave enabled"}
          </p>

        </div>

        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={
            !dirty ||
            saving ||
            !draftReady ||
            draftStatus === "saving" ||
            draftStatus === "error" ||
            draftConflict ||
            !content.trim()
          }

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
