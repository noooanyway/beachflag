"use client";

import { useState } from "react";
import { CurrentFlagCard } from "./current-flag-card";
import { ReportFlagForm } from "./report-flag-form";
import { ReportHistory } from "./report-history";
import type { PublicFlagState, PublicReport } from "@/lib/ui/types";

interface BeachDetailClientProps {
  beachId: string;
  initialState: PublicFlagState | null;
  initialReports: PublicReport[];
}

export function BeachDetailClient({
  beachId,
  initialState,
  initialReports
}: BeachDetailClientProps) {
  const [state, setState] = useState(initialState);
  const [reports, setReports] = useState(initialReports);

  return (
    <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
      <div className="grid gap-6">
        <CurrentFlagCard state={state} />
        <ReportHistory reports={reports} />
      </div>
      <ReportFlagForm
        beachId={beachId}
        currentColor={state?.currentColor}
        onReportCreated={(result) => {
          setState(result.state);
          setReports((currentReports) => [result.report, ...currentReports]);
        }}
      />
    </div>
  );
}
