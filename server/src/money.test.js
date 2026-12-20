import assert from "node:assert/strict";
import test from "node:test";

import { formatMoney, parseMoney, taxFromRate } from "./money.js";

test("money stays in paise", () => {
  assert.equal(formatMoney(parseMoney("1250.5")), "1250.50");
  assert.equal(formatMoney(taxFromRate(parseMoney("100.00"), 250n)), "2.50");
});
