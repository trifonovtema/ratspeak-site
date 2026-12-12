import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";
import { defineConfig, globalIgnores } from "eslint/config";

const tsProject = ["./tsconfig.app.json", "./tsconfig.node.json"];
const tsconfigRootDir = new URL("./", import.meta.url).pathname;

/*
 * Feature-Sliced Design, enforced (AGENTS.md, "Architecture").
 *
 * Layers from top to bottom: app, pages, widgets, features, entities, shared.
 * A module imports only from layers below its own; a slice of another layer
 * only through its public `index.ts` (`@/features/FlashFirmware`, never
 * `@/features/FlashFirmware/model/plan.ts`). Inside its own slice a module
 * uses relative imports, so `@/<own layer>/...` is forbidden too: that also
 * rules out one slice importing a sibling slice of the same layer.
 * `shared` has no slices; its segments import each other freely.
 */
const LAYERS = ["app", "pages", "widgets", "features", "entities", "shared"];
const SLICED = ["pages", "widgets", "features", "entities"];

const deepImportPatterns = SLICED.map((layer) => ({
  group: [`@/${layer}/*/**`],
  message: `Import a ${layer} slice only through its public index.ts (@/${layer}/<Slice>).`,
}));

const layerRules = LAYERS.map((layer, index) => {
  const forbidden = LAYERS.slice(0, index);
  const patterns = [...deepImportPatterns];
  if (forbidden.length > 0) {
    patterns.push({
      group: forbidden
        .map((upper) => `@/${upper}`)
        .flatMap((p) => [p, `${p}/**`]),
      message: `${layer} must not import from a higher layer (${forbidden.join(", ")}).`,
    });
  }
  if (SLICED.includes(layer)) {
    patterns.push({
      group: [`@/${layer}`, `@/${layer}/**`],
      message: `Inside ${layer} use relative imports in your own slice; another ${layer} slice is off limits.`,
    });
  }
  return {
    files: [`src/${layer}/**/*.{ts,tsx}`],
    rules: { "no-restricted-imports": ["error", { patterns }] },
  };
});

export default defineConfig([
  globalIgnores([
    "dist",
    "dist-e2e",
    "coverage",
    ".playwright",
    "test-results",
    "playwright-report",
    "release/out",
  ]),
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      "react-refresh/only-export-components": "off",
      "@typescript-eslint/no-floating-promises": [
        "error",
        { ignoreVoid: true },
      ],
      "@typescript-eslint/no-misused-promises": [
        "error",
        { checksVoidReturn: { attributes: false } },
      ],
    },
    extends: [
      js.configs.recommended,
      ...tseslint.configs.recommendedTypeChecked,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
      parserOptions: {
        project: tsProject,
        tsconfigRootDir,
      },
    },
  },
  ...layerRules,
  {
    files: ["**/*.test.{ts,tsx}", "e2e/**/*.ts"],
    rules: {
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-return": "off",
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/require-await": "off",
      "@typescript-eslint/unbound-method": "off",
      "@typescript-eslint/no-non-null-assertion": "off",
    },
  },
  {
    files: ["scripts/**/*.{js,mjs}", "eslint.config.js"],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },
]);
