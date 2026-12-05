
"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import VersionHistory from "./VersionHistory";

import {
  loadResumeSource,
  saveResumeSource,
  loadResumeDraft,
  saveResumeDraft,
  discardResumeDraft,
} from "@/lib/resume-api";

const MonacoEditor = dynamic(
  () => import("@monaco-editor/react"),
  {
    ssr: false,
    loading: () => <p>Loading editor...</p>,
  }
);

type DraftStatus = "idle" | "saving" | "saved" | "error";

export default function LatexEditor({
  resumeId,
}: {
  resumeId: string;
}) {
  const [name, setName] = useState("");
  const [content, setContent] = useState("");
  const [savedContent, setSavedContent] = useState("");
  const [version, setVersion] = useState(1);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [draftStatus, setDraftStatus] =
    useState<DraftStatus>("idle");

  const [draftReady, setDraftReady] = useState(false);
  const [draftConflict, setDraftConflict] = useState(false);

  const draftRevision = useRef(0);
  const draftBaseVersion = useRef(1);
  const lastDraftContent = useRef("");
  const currentContent = useRef("");

  const autosaveRunning = useRef(false);
  const autosaveBlocked = useRef(false);
  const manualSaveRunning = useRef(false);

  const dirty = content !== savedContent;

  // --------------------------------------------------
  // 1. Load permanent source and recover draft
  // --------------------------------------------------

  useEffect(() => {
    let active = true;

    async function initialize() {
      setLoading(true);

      try {
        const source = await loadResumeSource(resumeId);

        if (!active) return;

        setName(source.name);
        setVersion(source.version_number);
        setSavedContent(source.content);
        setContent(source.content);

        draftBaseVersion.current = source.version_number;
        lastDraftContent.current = source.content;
        currentContent.current = source.content;

        try {
          const draft = await loadResumeDraft(resumeId);

          if (!active) return;

          draftRevision.current = draft.revision;

          const canRecover =
            draft.content !== null &&
            draft.base_version === source.version_number;

          if (canRecover) {
            const recovered = draft.content!;

            setContent(recovered);
            currentContent.current = recovered;
            lastDraftContent.current = recovered;

            setDraftStatus("saved");
          } else if (draft.content !== null) {
            setDraftConflict(true);
            autosaveBlocked.current = true;

            setError(
              "An older draft exists. It was not applied because the saved version changed."
            );
          }
        } catch {
          if (!active) return;

          // Permanent editing can still work without
          // draft autosave.
          autosaveBlocked.current = true;
          setDraftStatus("error");

          setError(
            "Unable to load draft information. You can still save a permanent version."
          );
        }

        if (active) {
          setDraftReady(true);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to open resume."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void initialize();

    return () => {
      active = false;
    };
  }, [resumeId]);

  // --------------------------------------------------
  // 2. Track current editor content
  // --------------------------------------------------

  useEffect(() => {
    currentContent.current = content;
  }, [content]);

  // --------------------------------------------------
  // 3. Warn about unsaved permanent changes
  // --------------------------------------------------

  useEffect(() => {
    function warnBeforeLeaving(event: BeforeUnloadEvent) {
      if (dirty) {
        event.preventDefault();
      }
    }

    window.addEventListener(
      "beforeunload",
      warnBeforeLeaving
    );

    return () => {
      window.removeEventListener(
        "beforeunload",
        warnBeforeLeaving
      );
    };
  }, [dirty]);

  // --------------------------------------------------
  // 4. Automatic draft saving
  // --------------------------------------------------

  useEffect(() => {
    if (
      !draftReady ||
      saving ||
      manualSaveRunning.current ||
      autosaveBlocked.current ||
      content === savedContent ||
      content === lastDraftContent.current
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      async function runAutosave() {
        if (
          autosaveRunning.current ||
          manualSaveRunning.current
        ) {
          return;
        }

        autosaveRunning.current = true;
        setDraftStatus("saving");

        try {
          while (
            !autosaveBlocked.current &&
            !manualSaveRunning.current &&
            currentContent.current !==
              lastDraftContent.current
          ) {
            const snapshot = currentContent.current;

            const nextRevision = await saveResumeDraft(
              resumeId,
              snapshot,
              draftBaseVersion.current,
              draftRevision.current
            );

            draftRevision.current = nextRevision;
            lastDraftContent.current = snapshot;
          }

          if (!autosaveBlocked.current) {
            setDraftStatus("saved");
            setError("");
          }
        } catch (err) {
          autosaveBlocked.current = true;
          setDraftStatus("error");

          setError(
            err instanceof Error
              ? err.message
              : "Draft autosave failed."
          );
        } finally {
          autosaveRunning.current = false;
        }
      }

      void runAutosave();
    }, 1200);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    content,
    savedContent,
    draftReady,
    saving,
    resumeId,
  ]);

  // --------------------------------------------------
  // 5. Retry autosave after a failure
  // --------------------------------------------------

  async function handleRetryAutosave() {
    if (
      autosaveRunning.current ||
      manualSaveRunning.current ||
      !draftReady ||
      draftConflict
    ) {
      return;
    }

    setError("");

    try {
      // Refresh the revision before retrying.
      const draft = await loadResumeDraft(resumeId);

      draftRevision.current = draft.revision;

      if (
        draft.content !== null &&
        draft.base_version !== version
      ) {
        setDraftConflict(true);
        autosaveBlocked.current = true;

        setError(
          "The draft belongs to an older saved version. Resolve it before autosaving."
        );
        return;
      }

      autosaveBlocked.current = false;
      lastDraftContent.current = draft.content ?? "";

      if (!dirty) {
        setDraftStatus("idle");
        return;
      }

      autosaveRunning.current = true;
      setDraftStatus("saving");

      // Capture the latest editor content.
      const snapshot = currentContent.current;

      const nextRevision = await saveResumeDraft(
        resumeId,
        snapshot,
        draftBaseVersion.current,
        draftRevision.current
      );

      draftRevision.current = nextRevision;
      lastDraftContent.current = snapshot;

      setDraftStatus("saved");
      setMessage("Draft saved successfully.");
    } catch (err) {
      autosaveBlocked.current = true;
      setDraftStatus("error");

      setError(
        err instanceof Error
          ? err.message
          : "Draft retry failed."
      );
    } finally {
      autosaveRunning.current = false;
    }
  }

  // --------------------------------------------------
  // 6. Clean up draft after permanent save
  // --------------------------------------------------

  async function cleanupDraft(
    newVersion: number,
    savedText: string
  ) {
    draftBaseVersion.current = newVersion;
    lastDraftContent.current = savedText;

    try {
      await discardResumeDraft(resumeId);

      const current = await loadResumeDraft(resumeId);

      draftRevision.current = current.revision;
      autosaveBlocked.current = false;
      setDraftConflict(false);
      setDraftStatus("idle");
    } catch {
      autosaveBlocked.current = true;
      setDraftStatus("error");

      setError(
        "Permanent version saved, but draft cleanup could not be confirmed."
      );
    }
  }

  // --------------------------------------------------
  // 7. Manual permanent save
  // --------------------------------------------------

  async function handleSave() {
    if (
      !dirty ||
      !draftReady ||
      saving ||
      manualSaveRunning.current ||
      autosaveRunning.current ||
      draftStatus === "saving" ||
      draftConflict ||
      !content.trim()
    ) {
      return;
    }

    manualSaveRunning.current = true;
    setSaving(true);
    setError("");
    setMessage("");

    const snapshot = content;

    try {
      const nextVersion = await saveResumeSource(
        resumeId,
        snapshot,
        version
      );

      setVersion(nextVersion);
      setSavedContent(snapshot);

      setMessage(
        `Version ${nextVersion} saved successfully.`
      );

      await cleanupDraft(nextVersion, snapshot);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save permanent version."
      );
    } finally {
      manualSaveRunning.current = false;
      setSaving(false);
    }
  }

  // --------------------------------------------------
  // 8. Restore historical version
  // --------------------------------------------------

  async function handleRestore(
    restoredContent: string
  ) {
    if (
      !draftReady ||
      saving ||
      manualSaveRunning.current ||
      autosaveRunning.current ||
      draftStatus === "saving" ||
      draftConflict
    ) {
      throw new Error(
        "Another save is in progress or the draft needs attention."
      );
    }

    if (
      dirty &&
      !window.confirm(
        "Restoring will replace your unsaved edits. Continue?"
      )
    ) {
      return;
    }

    manualSaveRunning.current = true;
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const nextVersion = await saveResumeSource(
        resumeId,
        restoredContent,
        version
      );

      setContent(restoredContent);
      currentContent.current = restoredContent;

      setSavedContent(restoredContent);
      setVersion(nextVersion);

      setMessage(
        `Restored successfully as version ${nextVersion}.`
      );

      await cleanupDraft(
        nextVersion,
        restoredContent
      );
    } catch (err) {
      const restoreError =
        err instanceof Error
          ? err
          : new Error("Unable to restore version.");

      setError(restoreError.message);
      throw restoreError;
    } finally {
      manualSaveRunning.current = false;
      setSaving(false);
    }
  }

  // --------------------------------------------------
  // 9. Loading and error states
  // --------------------------------------------------

  if (loading) {
    return (
      <p role="status">
        Loading LaTeX source...
      </p>
    );
  }

  if (!name) {
    return (
      <p role="alert">
        {error || "Resume unavailable."}
      </p>
    );
  }

  // --------------------------------------------------
  // 10. Editor interface
  // --------------------------------------------------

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

          <h1 className="mt-3 text-2xl font-semibold">
            {name}
          </h1>

          <p className="mt-1 text-sm text-stone-500">
            Version {version} ·{" "}
            {dirty ? "Unsaved changes" : "Saved"}
          </p>

          <p
            role="status"
            className="mt-1 text-xs text-stone-500"
          >
            {draftStatus === "idle" &&
              "Draft autosave enabled"}

            {draftStatus === "saving" &&
              "Saving draft..."}

            {draftStatus === "saved" &&
              "Draft saved automatically"}

            {draftStatus === "error" &&
              "Draft autosave failed"}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {draftStatus === "error" &&
            !draftConflict && (
              <button
                type="button"
                onClick={() =>
                  void handleRetryAutosave()
                }
                disabled={saving}
                className="rounded-lg border border-stone-300 px-4 py-2.5 text-sm font-medium hover:bg-stone-50 disabled:opacity-40"
              >
                Retry autosave
              </button>
            )}

          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={
              !dirty ||
              saving ||
              !draftReady ||
              draftStatus === "saving" ||
              draftConflict ||
              !content.trim()
            }
            className="rounded-lg bg-stone-900 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-40"
          >
            {saving
              ? "Saving..."
              : "Save new version"}
          </button>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {message && (
        <p
          role="status"
          className="text-sm text-green-700"
        >
          {message}
        </p>
      )}

      <div className="overflow-hidden rounded-xl border border-stone-200">
        <MonacoEditor
          height="65vh"
          language="latex"
          theme="vs-light"
          value={content}
          onChange={(value) =>
            setContent(value ?? "")
          }
          options={{
            minimap: { enabled: false },
            automaticLayout: true,
            fontSize: 14,
            wordWrap: "on",
            scrollBeyondLastLine: false,
          }}
        />
      </div>

      <VersionHistory
        resumeId={resumeId}
        latestVersion={version}
        latestContent={savedContent}
        onRestore={handleRestore}
      />
    </main>
  );
}
