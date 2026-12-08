import type { Prisma } from "@prisma/client";
import { planConsensusRewards } from "@/domain/reputation/consensus";
import type { CalculatedFlagState, FlagColor, FlagReportInput } from "@/domain/flags/types";
import { createReputationEventInTransaction } from "./reputation";

export async function rewardVerifiedConsensus(tx: Prisma.TransactionClient, beachId: string,
  reports: FlagReportInput[], state: CalculatedFlagState, previousColor: FlagColor | null, now: Date) {
  const rewards = planConsensusRewards(reports, state, previousColor, now).sort((a, b) => a.userId.localeCompare(b.userId));
  for (const reward of rewards) {
    const alreadyRewarded = await tx.reputationEvent.findFirst({ where: {
      flagReportId: reward.reportId, type: { in: ["report_confirmed", "report_helped_change"] }
    }, select: { id: true } });
    if (alreadyRewarded) continue;
    await createReputationEventInTransaction(tx, {
      userId: reward.userId, type: reward.type, dedupKey: reward.dedupKey,
      flagReportId: reward.reportId, beachId,
      reason: reward.type === "report_helped_change"
        ? "Observação que ajudou a mudar a bandeira, corroborada por uma fonte verificada."
        : "Observação corroborada por uma fonte verificada independente.",
      metadata: { referenceReportId: reward.anchorId, policy: "verified-consensus-v1" }
    });
  }
}
