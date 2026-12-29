import { expect, test } from "vitest";
import { parseRoute, routeHref } from "./route";

test("round-trips routes through the query string", () => {
  for (const r of [{ name: "overview" }, { name: "cases" }, { name: "cases", upload: true }, { name: "case", id: "a b" }, { name: "log" }, { name: "workspace" }] as const) {
    expect(parseRoute(new URL(routeHref(r), "http://x").search)).toEqual(r);
  }
  expect(parseRoute("?unknown=1")).toEqual({ name: "overview" });
});
