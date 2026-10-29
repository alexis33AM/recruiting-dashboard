import { describe, expect, it } from "vitest";

import { parseDriverNames } from "@/lib/slack/driver-text";

describe("channel driver names", () => {
  it("reads the name before the city and state", () => {
    expect(parseDriverNames("Lay Sokly, Gary IN")).toEqual([{ first: "Lay", last: "Sokly" }]);
    expect(parseDriverNames("Mark Mark, Gary IN")).toEqual([{ first: "Mark", last: "Mark" }]);
    expect(parseDriverNames("Franklin Michael Cleo, Gary IN")).toEqual([
      { first: "Franklin", last: "Michael Cleo" },
    ]);
    expect(parseDriverNames("Cordarius Kevon Gary IN")).toEqual([{ first: "Cordarius", last: "Kevon" }]);
  });

  it("reads a name before a short location and ignores the recruiter tag", () => {
    expect(parseDriverNames("Chad Young FL-Jax <@USASA>")).toEqual([{ first: "Chad", last: "Young" }]);
    expect(parseDriverNames("Joshua Connolly FL-Jax")).toEqual([{ first: "Joshua", last: "Connolly" }]);
    expect(parseDriverNames("Malachi Johnson tx")).toEqual([{ first: "Malachi", last: "Johnson" }]);
  });

  it("reads both drivers when a post names two people", () => {
    expect(parseDriverNames("Darin Jarman / Daye Priscilla jax-fl <@ULAKE>")).toEqual([
      { first: "Darin", last: "Jarman" },
      { first: "Daye", last: "Priscilla" },
    ]);
  });

  it("does not treat a normal sentence as a driver", () => {
    expect(parseDriverNames("please review the new driver packet for lane 4")).toBeNull();
    expect(parseDriverNames("Practice for JM")).toBeNull();
    expect(parseDriverNames("please come in")).toBeNull();
  });
});
