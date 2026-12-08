import { describe, expect, it } from "vitest";
import { parseApaBeaches } from "@/domain/beaches/catalogue";

const feature = (code = 123) => ({
  attributes: { codigo_praia: code, nome_praia: "Praia de São João", concelho: "ALMADA" },
  geometry: { x: -9.25, y: 38.65 }
});

describe("APA beach catalogue", () => {
  it("uses the official identifier and preserves WGS84 longitude/latitude order", () => {
    expect(parseApaBeaches([feature()])[0]).toEqual({
      officialCode: "123", name: "Praia de São João", municipality: "ALMADA",
      longitude: -9.25, latitude: 38.65, slug: "praia-de-sao-joao-123"
    });
  });

  it("keeps different beaches with identical names distinct", () => {
    const beaches = parseApaBeaches([feature(123), feature(456)]);
    expect(new Set(beaches.map((beach) => beach.slug)).size).toBe(2);
  });

  it("rejects duplicated codes and invalid or missing coordinates", () => {
    expect(() => parseApaBeaches([feature(), feature()])).toThrow("Código APA repetido");
    expect(() => parseApaBeaches([{ ...feature(), geometry: { x: 38.65, y: -9.25 } }])).toThrow();
    expect(() => parseApaBeaches([{ attributes: feature().attributes }])).toThrow();
  });
});
