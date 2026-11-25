
import type { LucideIcon } from "lucide-react";

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  description: string;
};

export default function EmptyState({
  icon: Icon,
  title,
  description,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E5E2DB] bg-[#FAF9F6] px-6 py-12 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-xl bg-white">
        <Icon className="size-6 text-[#77746E]" />
      </div>

      <h3 className="text-sm font-semibold text-[#262522]">
        {title}
      </h3>

      <p className="mt-2 max-w-xs text-sm leading-6 text-[#77746E]">
        {description}
      </p>
    </div>
  );
}
