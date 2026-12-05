
"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

import {
  listResumeVersions,
  loadResumeSource,
  type ResumeVersionRecord,
} from "@/lib/resume-api";

const DiffEditor = dynamic(
  () => import("@monaco-editor/react").then((m) => m.DiffEditor),
  { ssr: false, loading: () => <p>Loading comparison...</p> }
);

type Props = {
  resumeId: string;
  latestVersion: number;
  latestContent: string;
  onRestore: (content: string) => Promise<void>;
};

export default function VersionHistory({
  resumeId,
  latestVersion,
  latestContent,
  onRestore,
}: Props) {
  const [versions, setVersions] = useState<ResumeVersionRecord[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [selectedContent, setSelectedContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    listResumeVersions(resumeId)
      .then((records) => {
        if (active) setVersions(records);
      })
      .catch(() => {
        if (active) setError("Unable to load version history.");
      });

    return () => {
      active = false;
    };
  }, [resumeId, latestVersion]);

  async function selectVersion(version: number) {
    setBusy(true);
    setError("");

    try {
      const source = await loadResumeSource(resumeId, version);
      setSelected(version);
      setSelectedContent(source.content);
    } catch {
      setError("Unable to load selected version.");
    } finally {
      setBusy(false);
    }
  }

  async function restoreSelected() {
    if (selected === null || busy) return;

    const confirmed = window.confirm(
      `Restore version ${selected}? A new version will be created.`
    );
    if (!confirmed) return;

    setBusy(true);
    setError("");

    try {
      await onRestore(selectedContent);
      setSelected(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Restore failed."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-stone-200 bg-white p-5">
      <h2 className="text-lg font-semibold">Version history</h2>

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {versions.map((version) => (
          <button
            key={version.version_number}
            type="button"
            disabled={busy}
            onClick={() => void selectVersion(version.version_number)}
            className="rounded-lg border border-stone-200 px-3 py-2 text-sm hover:bg-stone-50 disabled:opacity-50"
          >
            Version {version.version_number}
            <span className="ml-2 text-xs text-stone-500">
              {new Date(version.created_at).toLocaleDateString()}
            </span>
          </button>
        ))}
      </div>

      {selected !== null && (
        <div className="space-y-3">
          <p className="text-sm text-stone-600">
            Comparing version {selected} with latest saved
            version {latestVersion}
          </p>

          <div className="overflow-hidden rounded-lg border border-stone-200">
            <DiffEditor
              height="50vh"
              language="latex"
              theme="vs-light"
              original={selectedContent}
              modified={latestContent}
              options={{
                readOnly: true,
                minimap: { enabled: false },
                automaticLayout: true,
                renderSideBySide: true,
              }}
            />
          </div>

          {selected !== latestVersion && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void restoreSelected()}
              className="rounded-lg bg-stone-900 px-4 py-2 text-sm text-white disabled:opacity-50"
            >
              {busy ? "Restoring..." : `Restore version ${selected}`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
