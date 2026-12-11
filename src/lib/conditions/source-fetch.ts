export async function fetchSource(url: URL, seconds: number, kind: "json" | "text" = "json") {
  try {
    const response = await fetch(url, { next: { revalidate: seconds }, redirect: "error", signal: AbortSignal.timeout(6000), headers: { Accept: kind === "json" ? "application/json" : "text/html" } });
    if (!response.ok || !response.body) { await response.body?.cancel(); return null; }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let text = ""; let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 2_000_000) return null;
        text += decoder.decode(value, { stream: true });
      }
      text += decoder.decode();
      return kind === "json" ? JSON.parse(text) as unknown : text;
    } finally { await reader.cancel().catch(() => undefined); }
  } catch { return null; }
}
