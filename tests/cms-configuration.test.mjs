import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { stringify } from "yaml";
import { validateCms } from "../scripts/validate-cms.mjs";

const source = readFileSync(".pages.yml", "utf8");

test("CMS collection views use the supported sort list and nested default ordering", () => {
  for (const [name, field] of [["races", "date"], ["videos", "order"]]) {
    const config = validateCms(source);
    const { view } = config.content.find((entry) => entry.name === name);
    assert.deepEqual(view.sort, [field]);
    assert.deepEqual(view.default, { sort: field, order: "asc" });

    view.sort = field;
    view.order = "asc";
    assert.throws(() => validateCms(stringify(config)), /view\.sort трябва да е масив/);
    view.sort = [42];
    assert.throws(() => validateCms(stringify(config)), /view\.sort трябва да е масив/);
    view.sort = [field];
    assert.throws(() => validateCms(stringify(config)), /view\.default\.order вместо view\.order/);
  }
});

test("the homepage reference list keeps its limit and supports the older CMS list schema", () => {
  const config = validateCms(source);
  const settings = config.content.find((entry) => entry.name === "site");
  const home = settings.fields.find((field) => field.name === "home");
  const selectedPosts = home.fields.find((field) => field.name === "selectedPosts");
  assert.deepEqual(selectedPosts.list, { max: 3, collapsible: true });
});
