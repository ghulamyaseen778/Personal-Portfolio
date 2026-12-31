import test from "node:test";
import assert from "node:assert/strict";
import { levels, scenario, checkLevel } from "../src/practice/routingLevels.ts";
import { execute, hint, health } from "../src/practice/routing.ts";
import { routingQuiz, quizOrder } from "../src/practice/routingQuiz.ts";

test("all levels start broken and can be solved independently using the command guide", () => {
  assert.ok(levels.length > 10);
  const seen = new Set();
  for (const level of levels) {
    const net = scenario(level);
    seen.add(JSON.stringify(net));
    assert.ok(checkLevel(level, net).length, level.title);
    const before = structuredClone(net);
    checkLevel(level, net);
    assert.deepEqual(net, before);
    for (const link of net.links) {
      for (let i = 0; i < 14 && health(net, link) !== "Ready"; i++) {
        const tip = hint(net, link, link.a.host);
        execute(net, tip.name, tip.cmd);
      }
    }
    if (level.startup) {
      assert.match(checkLevel(level, net).join(" "), /lab save/);
      execute(net, "Blue", "lab save");
    }
    assert.deepEqual(checkLevel(level, net), [], level.title);
    net.links.pop();
    assert.ok(checkLevel(level, net).length);
    assert.deepEqual(scenario(level), before);
  }
  assert.equal(seen.size, levels.length);
});

test("quiz shuffles all questions and choices and preserves answers on resume", () => {
  assert.ok(routingQuiz.length > 50);
  const originals = new Map(routingQuiz.map((q) => [q.id, q]));
  assert.equal(originals.size, routingQuiz.length);
  assert.equal(
    new Set(routingQuiz.map((q) => q.question)).size,
    routingQuiz.length,
  );
  const first = quizOrder(180);
  assert.deepEqual(first, quizOrder(180));
  assert.notDeepEqual(
    first.map((q) => q.id),
    quizOrder(181).map((q) => q.id),
  );
  assert.equal(new Set(first.map((q) => q.id)).size, routingQuiz.length);
  assert.equal(new Set(first.map((q) => q.answer)).size, 3);
  for (const q of first) {
    const source = originals.get(q.id);
    assert.equal(q.options[q.answer], source.options[source.answer]);
    assert.equal(new Set(q.options).size, 3);
    assert.ok(q.rationale);
  }
});
