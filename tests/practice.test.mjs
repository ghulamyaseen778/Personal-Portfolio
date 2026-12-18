// Run with Node 24 or newer using node --test.
import test from "node:test";
import assert from "node:assert/strict";
import { getLab, labModules } from "../src/practice/labs.ts";
import {
  compileQuest,
  mongoQuestLevels,
} from "../src/practice/mongoQuestLevels.ts";
import {
  demoQueries,
  executeQuery,
  orderSummaryQuery,
} from "../src/practice/mongoSimulator.ts";

test("Every quiz has a valid answer key and unknown slugs stay unknown", () => {
  assert.equal(getLab("constructor"), undefined);
  for (const lab of Object.values(labModules)) {
    assert.ok(lab.challenges.length);
    for (const challenge of lab.challenges) {
      assert.ok(challenge.options[challenge.answer], challenge.title);
    }
  }
});

test("All twelve solutions run against local data", () => {
  const expectedCounts = [3, 3, 2, 2, 3, 3, 1, 1, 2, 4, 2, 2];
  assert.equal(mongoQuestLevels.length, expectedCounts.length);
  for (const [i, level] of mongoQuestLevels.entries()) {
    const choices = Object.fromEntries(
      level.slots.map((slot) => [slot.id, slot.correctId]),
    );
    const result = executeQuery(compileQuest(level, choices));
    assert.equal(result.length, expectedCounts[i], level.title);
    if (level.id === "revenue")
      assert.deepEqual(result, [
        { _id: 2, revenue: 1200 },
        { _id: 1, revenue: 500 },
      ]);
    assert.throws(() => compileQuest(level, {}), /Choose one/);
  }
});

test("Presets return data and malformed queries report errors", () => {
  for (const { query } of demoQueries) assert.ok(executeQuery(query).length);
  const query = { collection: "users", filter: {} };
  assert.deepEqual(
    executeQuery({ ...query, projection: { _id: 1 }, limit: 1 }),
    [{ _id: 1 }],
  );
  assert.throws(
    () => executeQuery({ ...query, projection: { age: 0, name: 1 } }),
    /exclusion/,
  );
  assert.throws(() => executeQuery({ ...query, pipeline: false }), /Pipeline/);
  assert.throws(
    () => executeQuery({ ...query, limti: 1 }),
    /Unknown query field/,
  );
  assert.throws(
    () => executeQuery({ ...query, filter: { age: { $bad: 1 } } }),
    /Unsupported/,
  );
});

test("Homepage order summaries use the sandbox dataset", () => {
  assert.deepEqual(executeQuery(orderSummaryQuery("PAID")), [
    { _id: null, count: 2, total: 1700 },
  ]);
  assert.deepEqual(executeQuery(orderSummaryQuery("PENDING")), [
    { _id: null, count: 1, total: 800 },
  ]);
});
