const ANONYMOUS_USER_KEY_STORAGE_KEY = "beachflag.anonymousUserKey";

export function createAnonymousUserKey(randomId = crypto.randomUUID()) {
  return `anon-${randomId}`;
}

export function getOrCreateAnonymousUserKey(storage: Storage): string {
  const existingKey = storage.getItem(ANONYMOUS_USER_KEY_STORAGE_KEY);

  if (existingKey) {
    return existingKey;
  }

  const newKey = createAnonymousUserKey();
  storage.setItem(ANONYMOUS_USER_KEY_STORAGE_KEY, newKey);

  return newKey;
}

export { ANONYMOUS_USER_KEY_STORAGE_KEY };
