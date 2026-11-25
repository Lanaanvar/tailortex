
"use client";

import { useState } from "react";
import { ArrowLeft, ClipboardCheck, Sparkles } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type Intensity = "light" | "balanced" | "strong";

const resumeSections = [
  "Summary",
  "Experience",
  "Projects",
  "Technical Skills",
  "Education",
  "Leadership",
];

const intensities: {
  value: Intensity;
  label: string;
  description: string;
}[] = [
  {
    value: "light",
    label: "Light",
    description: "Small wording and keyword adjustments.",
  },
  {
    value: "balanced",
    label: "Balanced",
    description: "Reorder and refine relevant existing content.",
  },
  {
    value: "strong",
    label: "Strong",
    description: "More extensive rewriting using only verified facts.",
  },
];

export default function NewTailoringPage() {
  const [jobTitle, setJobTitle] = useState("");
  const [company, setCompany] = useState("");
  const [description, setDescription] = useState("");
  const [intensity, setIntensity] =
    useState<Intensity>("balanced");

  const [selectedSections, setSelectedSections] = useState<
    string[]
  >(["Summary", "Experience", "Projects", "Technical Skills"]);

  const [showReview, setShowReview] = useState(false);

  function toggleSection(section: string) {
    setSelectedSections((previous) =>
      previous.includes(section)
        ? previous.filter((item) => item !== section)
        : [...previous, section]
    );
    setShowReview(false);
  }

  const canReview =
    jobTitle.trim().length > 0 &&
    description.trim().length > 0 &&
    selectedSections.length > 0;

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-[#77746E] hover:text-[#262522]"
        >
          <ArrowLeft className="size-4" />
          Back to dashboard
        </Link>

        <div className="mt-6">
          <Badge
            variant="outline"
            className="border-[#DAD6CE] bg-white"
          >
            Local draft preview
          </Badge>

          <h1 className="tailortex-display mt-4 text-4xl font-semibold">
            Tailor with intention.
          </h1>

          <p className="mt-3 text-sm leading-7 text-[#77746E]">
            Describe the opportunity and choose what you
            want to refine. Your original experience and
            LaTeX template must remain authentic.
          </p>
        </div>
      </div>

      <Card className="border-[#E5E2DB] bg-white shadow-none">
        <CardHeader>
          <CardTitle className="text-lg">
            01 — Job Details
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-2 text-sm font-medium">
              <span>Job title *</span>
              <input
                value={jobTitle}
                onChange={(event) => {
                  setJobTitle(event.target.value);
                  setShowReview(false);
                }}
                placeholder="e.g. AI Engineer"
                className="w-full rounded-lg border border-[#DAD6CE] bg-white px-3 py-2.5 outline-none focus:ring-2 focus:ring-stone-300"
              />
            </label>

            <label className="space-y-2 text-sm font-medium">
              <span>Company (optional)</span>
              <input
                value={company}
                onChange={(event) => {
                  setCompany(event.target.value);
                  setShowReview(false);
                }}
                placeholder="Company name"
                className="w-full rounded-lg border border-[#DAD6CE] bg-white px-3 py-2.5 outline-none focus:ring-2 focus:ring-stone-300"
              />
            </label>
          </div>

          <label className="block space-y-2 text-sm font-medium">
            <span>Job description *</span>
            <textarea
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
                setShowReview(false);
              }}
              rows={8}
              placeholder="Paste the job requirements and responsibilities here..."
              className="w-full resize-y rounded-lg border border-[#DAD6CE] bg-white px-3 py-3 text-sm leading-6 outline-none focus:ring-2 focus:ring-stone-300"
            />
          </label>
        </CardContent>
      </Card>

      <Card className="border-[#E5E2DB] bg-white shadow-none">
        <CardHeader>
          <CardTitle className="text-lg">
            02 — Sections to Tailor
          </CardTitle>
        </CardHeader>

        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2">
            {resumeSections.map((section) => (
              <label
                key={section}
                className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#E5E2DB] p-4 text-sm"
              >
                <input
                  type="checkbox"
                  checked={selectedSections.includes(section)}
                  onChange={() => toggleSection(section)}
                  className="size-4 accent-stone-800"
                />
                {section}
              </label>
            ))}
          </div>
          <p className="mt-3 text-xs text-[#77746E]">
            These are draft preferences. Available sections
            will eventually be detected from your LaTeX resume.
          </p>
        </CardContent>
      </Card>

      <Card className="border-[#E5E2DB] bg-white shadow-none">
        <CardHeader>
          <CardTitle className="text-lg">
            03 — Tailoring Intensity
          </CardTitle>
        </CardHeader>

        <CardContent className="grid gap-3 md:grid-cols-3">
          {intensities.map((option) => (
            <label
              key={option.value}
              className={[
                "cursor-pointer rounded-xl border p-4",
                intensity === option.value
                  ? "border-stone-800 bg-[#F7F6F2]"
                  : "border-[#E5E2DB]",
              ].join(" ")}
            >
              <div className="flex items-center gap-2">
                <input
                  type="radio"
                  name="intensity"
                  value={option.value}
                  checked={intensity === option.value}
                  onChange={() => {
                    setIntensity(option.value);
                    setShowReview(false);
                  }}
                  className="accent-stone-800"
                />
                <span className="font-semibold">
                  {option.label}
                </span>
              </div>

              <p className="mt-2 text-xs leading-5 text-[#77746E]">
                {option.description}
              </p>
            </label>
          ))}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-lg text-xs leading-6 text-[#77746E]">
          No AI request will be made. This step only
          previews your selections in the browser.
        </p>

        <Button
          type="button"
          disabled={!canReview}
          onClick={() => setShowReview(true)}
          className="gap-2"
        >
          <ClipboardCheck className="size-4" />
          Review Draft Inputs
        </Button>
      </div>

      {showReview && (
        <Card className="border-[#DAD6CE] bg-[#F0EEE8] shadow-none">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="size-5" />
              Draft Review
            </CardTitle>
          </CardHeader>

          <CardContent className="space-y-4 text-sm">
            <div>
              <p className="text-[#77746E]">Opportunity</p>
              <p className="font-semibold">
                {jobTitle}
                {company.trim() ? ` — ${company}` : ""}
              </p>
            </div>

            <div>
              <p className="text-[#77746E]">
                Selected sections
              </p>
              <p>{selectedSections.join(", ")}</p>
            </div>

            <div>
              <p className="text-[#77746E]">
                Tailoring intensity
              </p>
              <p className="capitalize">{intensity}</p>
            </div>

            <div>
              <p className="text-[#77746E]">
                Job description
              </p>
              <p className="whitespace-pre-wrap break-words">
                {description}
              </p>
            </div>

            <div className="rounded-lg bg-white p-4 text-xs leading-6 text-[#77746E]">
              Preview only. Nothing has been saved, uploaded,
              or processed by AI. Resume selection and
              tailoring generation will be connected later.
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
