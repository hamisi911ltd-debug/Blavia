import { describe, expect, it } from "vitest";
import { KRA_TAX_TYPES, KRA_BANDS, rateForCode, codesForBusiness, defaultCodeFor, NON_VAT_CODE } from "@/lib/kraTax";

describe("KRA tax table", () => {
  it("gives every tax type a distinct band that KRA expects amounts for", () => {
    const codes = Object.values(KRA_TAX_TYPES).map((t) => t.code);
    expect(new Set(codes).size).toBe(codes.length);
    codes.forEach((c) => expect(KRA_BANDS).toContain(c));
  });

  it("resolves rates by code and treats unknown codes as untaxed", () => {
    expect(rateForCode(KRA_TAX_TYPES.standard.code)).toBe(16);
    expect(rateForCode(NON_VAT_CODE)).toBe(0);
    expect(rateForCode("ZZ")).toBe(0);
    expect(rateForCode(null)).toBe(0);
  });

  it("offers a non-VAT business exactly one, zero-rated option", () => {
    const options = codesForBusiness(false);
    expect(options).toHaveLength(1);
    expect(options[0].code).toBe(NON_VAT_CODE);
    expect(options[0].rate).toBe(0);
    expect(defaultCodeFor(false)).toBe(NON_VAT_CODE);
  });

  it("offers a VAT-registered business the standard rate by default", () => {
    expect(codesForBusiness(true).length).toBeGreaterThan(1);
    expect(defaultCodeFor(true)).toBe(KRA_TAX_TYPES.standard.code);
  });
});
