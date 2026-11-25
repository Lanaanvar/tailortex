
import { Settings2, ShieldCheck } from "lucide-react";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function SettingsPage() {
  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-[#77746E]">
          Workspace
        </p>

        <h1 className="tailortex-display mt-3 text-4xl font-semibold">
          Settings
        </h1>

        <p className="mt-3 text-sm text-[#77746E]">
          Manage your TailorTeX preferences and account.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="border-[#E5E2DB] bg-white shadow-none">
          <CardHeader>
            <Settings2 className="size-5 text-[#77746E]" />
            <CardTitle>Workspace Preferences</CardTitle>
          </CardHeader>
          <CardContent className="text-sm leading-7 text-[#77746E]">
            Resume preferences, page-count controls,
            and editor settings will be available here.
          </CardContent>
        </Card>

        <Card className="border-[#E5E2DB] bg-white shadow-none">
          <CardHeader>
            <ShieldCheck className="size-5 text-[#77746E]" />
            <CardTitle>Account & Security</CardTitle>
          </CardHeader>
          <CardContent className="text-sm leading-7 text-[#77746E]">
            Google authentication, account access, and
            AI usage information will be added later.
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
