
import { FileText, Package } from "lucide-react";

import type { Resume } from "@/lib/dashboard-data";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
} from "@/components/ui/card";

type ResumeCardProps = {
  resume: Resume;
};

export default function ResumeCard({
  resume,
}: ResumeCardProps) {
  const Icon =
    resume.fileType === "tex" ? FileText : Package;

  return (
    <Card className="border-[#E5E2DB] bg-white shadow-none">
      <CardContent className="flex items-start gap-4">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#F0EEE8]">
          <Icon className="size-5 text-[#57534E]" />
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-[#262522]">
            {resume.name}
          </p>

          <p className="mt-1 text-xs text-[#77746E]">
            Updated {resume.updatedAt}
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="secondary">
              {resume.fileType.toUpperCase()}
            </Badge>

            <Badge variant="outline">
              Version {resume.version}
            </Badge>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
