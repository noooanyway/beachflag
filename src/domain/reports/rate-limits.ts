export interface RateLimitRule {
  limit: number;
  windowSeconds: number;
}

export const RATE_LIMITS = {
  mlObservation: { limit: 30, windowSeconds: 60 },
  cameraPreview: { limit: 20, windowSeconds: 60 },
  loginNetwork: { limit: 30, windowSeconds: 15 * 60 },
  loginEmail: { limit: 10, windowSeconds: 15 * 60 },
  registerNetwork: { limit: 5, windowSeconds: 60 * 60 },
  registerEmail: { limit: 3, windowSeconds: 60 * 60 },
  accountNetwork: { limit: 30, windowSeconds: 15 * 60 },
  accountEmail: { limit: 3, windowSeconds: 60 * 60 },
  accountUser: { limit: 5, windowSeconds: 60 * 60 },
  reportNetwork: { limit: 40, windowSeconds: 10 * 60 },
  reportUser: { limit: 20, windowSeconds: 60 * 60 },
  uploadNetwork: { limit: 6, windowSeconds: 10 * 60 },
  uploadUser: { limit: 6, windowSeconds: 10 * 60 }
} satisfies Record<string, RateLimitRule>;

export type RateLimitPolicy = keyof typeof RATE_LIMITS;
