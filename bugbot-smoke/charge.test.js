import assert from "node:assert/strict";
import { charge } from "./charge.js";

assert.equal(charge(500, 1), 500);
assert.equal(charge(500, 3), 1500);
assert.equal(charge(0, 4), 0);
console.log("charge ok");
