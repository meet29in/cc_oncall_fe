import { describe, expect, it } from "vitest";

import { resolveIdentifier, toIdentifier } from "./identifiers";
import type { Schedule } from "./types";

describe("making an identifier", () => {
  // The API names older schedules by the same rules. See its migrations/migrations_test.go.
  it.each([
    ["Payments primary", "payments_primary"],
    ["Payments primary 2", "payments_primary_2"],
    ["  SNP Gateways -- 3PG (EU/US)", "snp_gateways_3pg_eu_us"],
    ["Équipe Réseau", "equipe_reseau"],
    ["支付网关", ""],
    ["!?", ""],
  ])("of %j", (text, identifier) => expect(toIdentifier(text)).toBe(identifier));

  it("leaves a good one as it is", () => {
    for (const identifier of ["3pg_gateway", "operational_gateway", "x", "2"]) expect(toIdentifier(identifier)).toBe(identifier);
  });

  it("cuts a long name to what the API takes", () => {
    const identifier = toIdentifier("Long ".repeat(20));
    expect(identifier).toBe("long_".repeat(12) + "long");
    expect(toIdentifier(`${"a".repeat(63)} b`)).toBe("a".repeat(63));
  });
});

it("finds a schedule by any of its identifiers", () => {
  const schedules = [
    { id: "1", identifier: "snp_gateways", aliases: ["3pg_gateway", "application_gateway"] },
    { id: "2", identifier: "infra_oncall", aliases: ["operational_gateway"] },
  ] as Schedule[];
  expect(resolveIdentifier(schedules, "snp_gateways")?.id).toBe("1");
  expect(resolveIdentifier(schedules, "Operational_Gateway")?.id).toBe("2");
  expect(resolveIdentifier(schedules, "gateway")).toBeUndefined();
});
