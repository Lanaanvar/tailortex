
import RecentSessions from "@/components/dashboard/RecentSessions";
import { dashboardData } from "@/lib/dashboard-data";

export default function SessionsPage() {
  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-[#77746E]">
          Tailoring History
        </p>

        <h1 className="tailortex-display mt-3 text-4xl font-semibold">
          Tailoring Sessions
        </h1>

        <p className="mt-3 text-sm leading-7 text-[#77746E]">
          Review your resume adaptations, drafts,
          and completed tailoring sessions.
        </p>
      </div>

      <RecentSessions sessions={dashboardData.sessions} />
    </div>
  );
}
