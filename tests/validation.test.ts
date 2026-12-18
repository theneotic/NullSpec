import test from "node:test";
import assert from "node:assert/strict";
import { parseLimit, parseSearchQuery, parseSlugList } from "../lib/validation";

test("parseLimit clamps between 1 and max", () => {
  assert.equal(parseLimit(null, 24, 100), 24);
  assert.equal(parseLimit("500", 24, 100), 100);
  assert.equal(parseLimit("0", 24, 100), 1);
  assert.equal(parseLimit("15", 24, 100), 15);
});

test("parseSearchQuery handles Unicode letters and numbers", () => {
  const res = parseSearchQuery("Galaxy S24 日本語");
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.ok(res.value.includes("Galaxy"));
  }
});

test("parseSlugList deduplicates and caps list length", () => {
  const res = parseSlugList("pixel-9,iphone-16,pixel-9,galaxy-s25", 4);
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.deepEqual(res.value, ["pixel-9", "iphone-16", "galaxy-s25"]);
  }
});
