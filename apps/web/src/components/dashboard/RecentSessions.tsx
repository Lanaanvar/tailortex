
import { Clock3 } from "lucide-react";

import type {
  TailoringSession,
} from "@/lib/dashboard-data";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import EmptyState from "./EmptyState";

type RecentSessionsProps = {
  sessions: TailoringSession[];
};

export default function RecentSessions({
  sessions,
}: RecentSessionsProps) {
  const recentSessions = [...sessions]
    .sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() -
        new Date(a.updatedAt).getTime()
    )
    .slice(0, 5);

  return (
    <Card className="border-[#E5E2DB] bg-white shadow-none">
      <CardHeader>
        <CardTitle className="text-base font-semibold">
          Recent Tailoring Sessions
        </CardTitle>

        <p className="text-sm text-[#77746E]">
          Your latest resume tailoring activity.
        </p>
      </CardHeader>

      <CardContent>
        {recentSessions.length === 0 ? (
          <EmptyState
            icon={Clock3}
            title="No tailoring sessions yet"
            description="Once you start tailoring resumes, your recent sessions will appear here."
          />
        ) : (
          <div className="divide-y divide-[#E5E2DB]">
            {recentSessions.map((session) => (
              <div
                key={session.id}
                className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="font-medium text-[#262522]">
                    {session.jobTitle}
                  </p>

                  <p className="mt-1 text-sm text-[#77746E]">
                    {session.company} · {session.resumeName}
                  </p>

                  <p className="mt-1 text-xs text-[#77746E]">
                    {session.updatedAt}
                  </p>
                </div>

                <Badge
                  variant={
                    session.status === "completed"
                      ? "secondary"
                      : "outline"
                  }
                >
                  {session.status === "completed"
                    ? "Completed"
                    : "Draft"}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
