import test from "node:test";
import assert from "node:assert/strict";
import { assertSafeTechApiUrl } from "../lib/providers/techapi";

test("assertSafeTechApiUrl allows same-origin HTTPS URLs", () => {
  const url = assertSafeTechApiUrl(
    "https://gettechapi.github.io/TechAPI/v1/phones.json",
    "https://gettechapi.github.io/TechAPI/v1"
  );
  assert.equal(url.origin, "https://gettechapi.github.io");
});

test("assertSafeTechApiUrl rejects off-origin and non-HTTPS URLs", () => {
  assert.throws(
    () =>
      assertSafeTechApiUrl(
        "https://evil.example.com/payload.json",
        "https://gettechapi.github.io/TechAPI/v1"
      ),
    /off-origin/i
  );
  assert.throws(
    () =>
      assertSafeTechApiUrl(
        "http://gettechapi.github.io/TechAPI/v1/phones.json",
        "https://gettechapi.github.io/TechAPI/v1"
      ),
    /non-HTTPS/i
  );
});
