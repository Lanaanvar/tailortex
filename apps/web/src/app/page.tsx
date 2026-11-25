import { ArrowUpRight, FileText, FolderOpen, Sparkles } from "lucide-react";

import BackendStatus from "@/components/BackendStatus";
import EmptyState from "@/components/dashboard/EmptyState";
import RecentSessions from "@/components/dashboard/RecentSessions";
import ResumeCard from "@/components/dashboard/ResumeCard";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { dashboardData } from "@/lib/dashboard-data";

export default function DashboardPage() {
  const { resumes, sessions } = dashboardData;

  const stats = [
    {
      label: "Master Resumes",
      value: resumes.length,
      description: "Your saved resume templates",
      icon: FileText,
    },
    {
      label: "Tailoring Sessions",
      value: sessions.length,
      description: "Drafts and completed sessions",
      icon: Sparkles,
    },
  ];

  return (
    <div className="space-y-9">
      {/* Page heading */}
      <section className="space-y-4">
        <Badge
          variant="outline"
          className="border-[#DAD6CE] bg-white text-[#77746E]"
        >
          Personal workspace
        </Badge>

        <div>
          <h1 className="tailortex-display text-4xl font-semibold leading-tight md:text-5xl">
            Your career, thoughtfully tailored.
          </h1>

          <p className="mt-4 max-w-2xl text-base leading-7 text-[#77746E]">
            Organize your master resumes, track tailoring sessions, and preserve
            the LaTeX designs you&apos;ve worked hard to create.
          </p>
        </div>
      </section>

      {/* Statistics */}
      <section className="grid gap-4 sm:grid-cols-2">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <Card
              key={stat.label}
              className="border-[#E5E2DB] bg-white shadow-none"
            >
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-medium text-[#77746E]">
                  {stat.label}
                </CardTitle>

                <Icon className="size-5 text-[#77746E]" />
              </CardHeader>

              <CardContent>
                <p className="tailortex-display text-4xl font-semibold">
                  {stat.value}
                </p>

                <p className="mt-2 text-sm text-[#77746E]">
                  {stat.description}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </section>

      {/* Master resumes */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">My Resumes</h2>

            <p className="mt-1 text-sm text-[#77746E]">
              Your original LaTeX resumes and projects.
            </p>
          </div>

          <span className="flex items-center gap-1 text-xs text-[#77746E]">
            Upload coming soon
            <ArrowUpRight className="size-3" />
          </span>
        </div>

        {resumes.length === 0 ? (
          <EmptyState
            icon={FolderOpen}
            title="Your resume library is empty"
            description="You'll soon be able to upload a .tex file or an entire Overleaf ZIP project."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {resumes.map((resume) => (
              <ResumeCard key={resume.id} resume={resume} />
            ))}
          </div>
        )}
      </section>

      {/* Sessions and API status */}
      <section className="grid items-start gap-6 lg:grid-cols-[1.3fr_1fr]">
        <RecentSessions sessions={sessions} />

        <div className="space-y-4">
          <Card className="border-[#E5E2DB] bg-white shadow-none">
            <CardHeader>
              <CardTitle className="text-base">Getting Started</CardTitle>
            </CardHeader>

            <CardContent className="space-y-3 text-sm leading-6 text-[#77746E]">
              <p>
                Your workspace structure is ready. Resume uploads and AI
                tailoring will be added in the next development sprints.
              </p>

              <div className="rounded-lg bg-[#F7F6F2] p-4">
                <p className="font-medium text-[#262522]">Next capability</p>

                <p className="mt-1">Upload and manage your master resume.</p>
              </div>
            </CardContent>
          </Card>

          <BackendStatus />
        </div>
      </section>
    </div>
  );
}
