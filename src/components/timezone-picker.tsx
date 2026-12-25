"use client";

import { useMemo } from "react";

import { Combobox, type OptionGroup } from "@/components/combobox";
import { useNow } from "@/lib/now";
import { zoneCity, zoneName, zoneOffset } from "@/lib/time";

/** Chooses an IANA timezone, with the likely ones listed first. */
export function TimezonePicker({ suggestions = [], ...props }: {
  suggestions?: { zone: string; note: string }[];
  value: string;
  onChange: (zone: string) => void;
  children?: React.ReactElement;
  id?: string;
  invalid?: boolean;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}) {
  const today = useNow(3_600_000);
  const everywhere = useMemo<OptionGroup>(() => ({
    heading: "All timezones",
    options: ["UTC", ...Intl.supportedValuesOf("timeZone").filter((zone) => zone !== "UTC")].map((zone) => ({
      value: zone,
      label: zone.replaceAll("_", " "),
      hint: zoneOffset(zone, today),
    })),
  }), [today]);
  const likely: OptionGroup = {
    heading: "Suggested",
    options: suggestions
      .filter(({ zone }, i) => suggestions.findIndex((s) => s.zone === zone) === i)
      .map(({ zone, note }) => ({ value: zone, label: zoneCity(zone), hint: zone === "UTC" ? note : `${note} · ${zoneOffset(zone, today)}` })),
  };
  return <Combobox {...props} display={zoneName(props.value, today)} groups={[likely, everywhere]} placeholder="Choose a timezone" search="Search cities and regions" />;
}
