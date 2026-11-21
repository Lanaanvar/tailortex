
import BackendStatus from "@/components/BackendStatus";

export default function Home() {
  return (
    <main className="min-h-screen bg-[#F7F5F0] px-6 py-16">
      <div className="mx-auto max-w-3xl">
        <div className="mb-12">
          <p className="mb-3 text-sm font-medium uppercase tracking-[0.2em] text-stone-500">
            AI-Powered Resume Tailoring
          </p>

          <h1 className="text-5xl font-semibold tracking-tight text-stone-900">
            TailorTeX
          </h1>

          <p className="mt-5 max-w-xl text-lg leading-relaxed text-stone-600">
            Tailor your LaTeX resume to job opportunities
            while preserving your original template,
            experience, and achievements.
          </p>
        </div>

        <BackendStatus />

        <p className="mt-8 text-sm text-stone-500">
          Milestone 1 — Frontend and Backend Integration
        </p>
      </div>
    </main>
  );
}
