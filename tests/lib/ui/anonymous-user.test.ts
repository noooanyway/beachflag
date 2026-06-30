import { describe, expect, it } from "vitest";
import {
  ANONYMOUS_USER_KEY_STORAGE_KEY,
  createAnonymousUserKey,
  getOrCreateAnonymousUserKey
} from "@/lib/ui/anonymous-user";

describe("anonymous user key", () => {
  it("creates a stable anonymous key format", () => {
    expect(createAnonymousUserKey("test-id")).toBe("anon-test-id");
  });

  it("reuses a key already stored in localStorage-compatible storage", () => {
    const storage = createMemoryStorage({
      [ANONYMOUS_USER_KEY_STORAGE_KEY]: "anon-existing"
    });

    expect(getOrCreateAnonymousUserKey(storage)).toBe("anon-existing");
  });
});

function createMemoryStorage(initialValues: Record<string, string>): Storage {
  const values = new Map(Object.entries(initialValues));

  return {
    get length() {
      return values.size;
    },
    clear() {
      values.clear();
    },
    getItem(key: string) {
      return values.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(values.keys())[index] ?? null;
    },
    removeItem(key: string) {
      values.delete(key);
    },
    setItem(key: string, value: string) {
      values.set(key, value);
    }
  };
}
