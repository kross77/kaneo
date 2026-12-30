import { expect, it } from "vite-plus/test";
import { formatSprintId, formatTaskIdentifier } from "./format-sprint-id";

it("builds sprint identifiers from the project key and sprint number", () => {
  expect(formatSprintId("ROU", 1)).toBe("S-ROU-1");
  expect(formatSprintId("ROU", 12)).toBe("S-ROU-12");
  expect(formatSprintId("ROU", null)).toBeNull();
  expect(formatSprintId(undefined, 1)).toBeNull();
});

it("puts the sprint identifier before the task identifier", () => {
  expect(formatTaskIdentifier("ROU", 17, 1)).toBe("S-ROU-1 · ROU-17");
  expect(formatTaskIdentifier("ROU", 17, null)).toBe("ROU-17");
  expect(formatTaskIdentifier("ROU", 82)).toBe("ROU-82");
});
