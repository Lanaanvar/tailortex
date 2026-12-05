
"use client";

import { useParams } from "next/navigation";
import LatexEditor from "@/components/resumes/LatexEditor";

export default function EditResumePage() {
  const params = useParams<{ resumeId: string }>();

  return <LatexEditor resumeId={params.resumeId} />;
}
