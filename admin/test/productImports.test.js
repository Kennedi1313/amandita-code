import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { transformFileSync } from "@babel/core";

const directory = new URL("../src/components/product/", import.meta.url);

test("product JSX components are imported or declared in scope", () => {
  const missing = [];
  for (const file of readdirSync(directory).filter((name) => name.endsWith(".jsx"))) {
    transformFileSync(fileURLToPath(new URL(file, directory)), {
      babelrc: false,
      configFile: false,
      code: false,
      parserOpts: { plugins: ["jsx"] },
      plugins: [
        {
          visitor: {
            JSXOpeningElement({ node, scope }) {
              let tag = node.name;
              while (tag.type === "JSXMemberExpression") tag = tag.object;
              if (/^[A-Z]/.test(tag.name) && !scope.hasBinding(tag.name)) {
                missing.push(`${file}:${tag.loc.start.line} <${tag.name}>`);
              }
            },
          },
        },
      ],
    });
  }
  assert.deepEqual(missing, []);
});
