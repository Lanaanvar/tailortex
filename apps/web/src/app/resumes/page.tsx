
import ResumeLibrary from "@/components/resumes/ResumeLibrary";

export default function ResumesPage() {
  return (
    <main className="space-y-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-widest text-stone-500">
          Workspace / Resumes
        </p>

        <h1 className="mt-2 text-3xl font-semibold text-stone-900">
          My Resumes
        </h1>

        <p className="mt-2 text-sm text-stone-600">
          Manage your master LaTeX resumes.
        </p>
      </div>

      <ResumeLibrary />
    </main>
  );
}
