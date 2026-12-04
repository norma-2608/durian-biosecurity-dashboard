import { describe, expect, it } from "vitest";

// Runner check only. T2 removes this file when the first real tests arrive.
describe("test runner", () => {
  it("runs a test", () => {
    expect(1 + 1).toBe(2);
  });
});
