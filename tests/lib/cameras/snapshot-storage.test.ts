import { describe, expect, it } from "vitest";
import { calculateCameraSnapshotHash } from "@/lib/cameras/snapshot-storage";

describe("camera snapshot storage helpers", () => {
  it("calculates stable hashes for duplicate snapshots", () => {
    const first = Buffer.from("same-image-bytes");
    const second = Buffer.from("same-image-bytes");

    expect(calculateCameraSnapshotHash(first)).toBe(
      calculateCameraSnapshotHash(second)
    );
  });

  it("calculates different hashes for different snapshots", () => {
    expect(calculateCameraSnapshotHash(Buffer.from("snapshot-a"))).not.toBe(
      calculateCameraSnapshotHash(Buffer.from("snapshot-b"))
    );
  });
});
