
import { ArrowUpRight, FileText, Sparkles } from "lucide-react";

import BackendStatus from "@/components/BackendStatus";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function DashboardPage() {
  return (
    <div className="space-y-10">
      <section className="flex flex-col gap-4">
        <Badge
          variant="outline"
          className="w-fit border-[#DAD6CE] bg-white text-[#77746E]"
        >
          Your personal workspace
        </Badge>

        <div>
          <h1 className="tailortex-display text-4xl font-semibold leading-tight md:text-5xl">
            Your career, thoughtfully tailored.
          </h1>

          <p className="mt-4 max-w-2xl text-base leading-7 text-[#77746E]">
            Manage your LaTeX resumes, adapt them to new
            opportunities, and keep your original design intact.
          </p>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <Card className="border-[#E5E2DB] bg-white shadow-none">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-medium text-[#77746E]">
              My Resumes
            </CardTitle>
            <FileText className="size-5 text-[#77746E]" />
          </CardHeader>
          <CardContent>
            <p className="tailortex-display text-4xl font-semibold">
              0
            </p>
            <p className="mt-2 text-sm text-[#77746E]">
              Resume uploads will appear here.
            </p>
          </CardContent>
        </Card>

        <Card className="border-[#E5E2DB] bg-white shadow-none">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-medium text-[#77746E]">
              Tailoring Sessions
            </CardTitle>
            <Sparkles className="size-5 text-[#77746E]" />
          </CardHeader>
          <CardContent>
            <p className="tailortex-display text-4xl font-semibold">
              0
            </p>
            <p className="mt-2 text-sm text-[#77746E]">
              Your tailored versions will appear here.
            </p>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card className="border-[#E5E2DB] bg-white shadow-none">
          <CardHeader>
            <CardTitle className="flex items-center justify-between text-base">
              Getting Started
              <ArrowUpRight className="size-4 text-[#77746E]" />
            </CardTitle>
          </CardHeader>

          <CardContent className="space-y-4">
            <p className="text-sm leading-7 text-[#77746E]">
              Your workspace is ready. Resume uploading,
              AI-powered tailoring, and LaTeX editing will
              become available as we build the next features.
            </p>

            <div className="rounded-xl border border-dashed border-[#DAD6CE] bg-[#FAF9F6] p-5">
              <p className="text-sm font-medium">
                First milestone: Add your master resume
              </p>
              <p className="mt-2 text-sm text-[#77746E]">
                Coming soon — upload a .tex file or Overleaf
                project ZIP.
              </p>
            </div>
          </CardContent>
        </Card>

        <BackendStatus />
      </section>
    </div>
  );
}
