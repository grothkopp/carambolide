import tseslint from "typescript-eslint";

const testCall =
  ":matches([callee.name=/^(test|it|describe)$/], [callee.object.name=/^(test|it|describe)$/], [callee.callee.object.name=/^(test|it|describe)$/], [callee.tag.object.name=/^(test|it|describe)$/])";

const testSyntax = [
  {
    selector: `CallExpression${testCall} > :matches(ArrowFunctionExpression, FunctionExpression)[body.body.length=0]`,
    message: "Write the assertion or remove the empty test.",
  },
  {
    selector: "MemberExpression[object.callee.name='expect'][property.name=/^(rejects|resolves)$/]",
    message: "Await the operation before asserting its result or caught error.",
  },
];

export default [
  // ESLint does not read .gitignore: without this it lints the build.
  { ignores: ["dist/", "playwright-report/", "test-results/"] },
  {
    files: ["**/*.{js,mjs,cjs,jsx,ts,mts,cts,tsx}"],
    languageOptions: { parser: tseslint.parser },
    rules: {
      "no-dupe-args": "error",
      "no-octal": "error",
      "no-useless-assignment": "error",
    },
  },
  {
    files: ["**/*.{test,spec}.{js,mjs,ts}", "tests/**/*.ts"],
    rules: { "no-restricted-syntax": ["error", ...testSyntax] },
  },
];
