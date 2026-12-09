import type { FlagColor } from "@/domain/flags";

export interface FlagVisionInput {
  cameraId: string;
  imageUrl: string;
  capturedAt: Date;
  // Fractions of the full oriented image: origin top-left, bounds [0, 1].
  roi?: { x: number; y: number; width: number; height: number };
}

export interface FlagVisionResult {
  flagColor: FlagColor;
  confidence: number;
  observedAt: Date;
  modelVersion: string;
  simulated: boolean;
}

export interface FlagVisionProvider {
  analyze(input: FlagVisionInput): Promise<FlagVisionResult>;
}

// Deliberately never publishes reports or pretends to detect a real color.
export class MockFlagVisionProvider implements FlagVisionProvider {
  async analyze(input: FlagVisionInput): Promise<FlagVisionResult> {
    return { flagColor: "unknown", confidence: 0, observedAt: input.capturedAt, modelVersion: "mock-not-configured", simulated: true };
  }
}

export function visionDisplay(observation: { observedAt: Date | string; flagColor: string; confidence: number; simulated: boolean } | null, now: number) {
  if (!observation) return { label: "Sem análise ML", stale: true, simulated: false };
  if (observation.simulated) return { label: "Simulação — sem deteção real", stale: true, simulated: true };
  const age = now - new Date(observation.observedAt).getTime();
  const stale = !Number.isFinite(age) || age < -60_000 || age > 120_000;
  return { label: stale ? "Sem análise ML recente" : "Última observação ML", stale, simulated: false };
}
