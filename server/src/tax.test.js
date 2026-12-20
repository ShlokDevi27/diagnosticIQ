import assert from "node:assert/strict";
import test from "node:test";

import { calculateLineTax } from "./tax.js";

test("same state splits GST into CGST and SGST", () => {
  const tax = calculateLineTax({
    quantity: 2,
    unitRate: "100.00",
    gstRate: "5.00",
    distributorState: "Gujarat",
    deliveryState: "Gujarat",
  });
  assert.equal(tax.taxableValue, "200.00");
  assert.equal(tax.cgstAmount, "5.00");
  assert.equal(tax.sgstAmount, "5.00");
  assert.equal(tax.igstAmount, "0.00");
  assert.equal(tax.lineTotal, "210.00");
});

test("different state charges IGST", () => {
  const tax = calculateLineTax({
    quantity: 1,
    unitRate: "100.00",
    gstRate: "5.00",
    distributorState: "Gujarat",
    deliveryState: "Maharashtra",
  });
  assert.equal(tax.igstAmount, "5.00");
  assert.equal(tax.cgstAmount, "0.00");
  assert.equal(tax.lineTotal, "105.00");
});

test("zero GST is a real rate", () => {
  const tax = calculateLineTax({
    quantity: 3,
    unitRate: "40.00",
    gstRate: "0.00",
    distributorState: "Gujarat",
    deliveryState: "Gujarat",
  });
  assert.equal(tax.lineTotal, "120.00");
});
