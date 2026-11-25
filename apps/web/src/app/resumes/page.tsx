
import { FolderOpen } from "lucide-react";

import EmptyState from "@/components/dashboard/EmptyState";
import ResumeCard from "@/components/dashboard/ResumeCard";
import { dashboardData } from "@/lib/dashboard-data";

export default function ResumesPage() {
  const resumes = dashboardData.resumes;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-[#77746E]">
          Resume Library
        </p>

        <h1 className="tailortex-display mt-3 text-4xl font-semibold">
          My Resumes
        </h1>

        <p className="mt-3 text-sm leading-7 text-[#77746E]">
          Your original LaTeX resumes will be stored here,
          with their templates and version history preserved.
        </p>
      </div>

      {resumes.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title="No resumes uploaded"
          description="Resume uploading and cloud storage will be introduced in the next development sprint."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {resumes.map((resume) => (
            <ResumeCard key={resume.id} resume={resume} />
          ))}
        </div>
      )}
    </div>
  );
}
