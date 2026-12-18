import test from "node:test";
import assert from "node:assert/strict";
import { safeHttpUrl } from "../lib/url";

test("safeHttpUrl allows https and http URLs", () => {
  assert.equal(safeHttpUrl("https://example.com/phone.jpg"), "https://example.com/phone.jpg");
  assert.equal(safeHttpUrl("http://example.com/phone.jpg"), "http://example.com/phone.jpg");
});

test("safeHttpUrl blocks javascript:, data:, and invalid schemes", () => {
  assert.equal(safeHttpUrl("javascript:alert(1)"), null);
  assert.equal(safeHttpUrl("data:text/html,<script>alert(1)</script>"), null);
  assert.equal(safeHttpUrl("ftp://example.com/file"), null);
  assert.equal(safeHttpUrl(""), null);
  assert.equal(safeHttpUrl(null), null);
});
