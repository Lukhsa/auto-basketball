import { test } from "node:test";
import { campaign } from "../scripts/campaign.ts";
import { createRun, initialProfile, restore, save } from "../src/state.ts";
import assert from "node:assert/strict";

test("45 complete seeded campaigns finish with valid inventories and one run record", () => {
  for (const starter of ["street", "hustle", "showtime"] as const)
    for (let seed = 1; seed <= 15; seed++) campaign(seed, starter);
});
test("save recovery isolates damaged profiles and restores interrupted battles safely", () => {
  const data = new Map<string, string>();
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => data.set(k, v),
      removeItem: (k: string) => data.delete(k),
    },
  });
  try {
    const r = createRun("street", "run", 9);
    r.phase = "battle";
    assert.ok(save(r, initialProfile()));
    data.set("court-kings.profile.v1", "broken json");
    assert.equal(restore().run?.phase, "prepare");
    assert.equal(restore().profile.coins, 0);
    data.set("court-kings.run.v1", '{"version":1,"roster":[null]}');
    assert.equal(restore().run, null);
  } finally {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
});
