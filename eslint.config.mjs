import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import prettierConfig from "eslint-config-prettier/flat";

const eslintConfig = [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "build/**",
      "out/**",
      "coverage/**",
      "next-env.d.ts",
      "src/generated/**",
    ],
  },
  ...nextCoreWebVitals,
  prettierConfig,
  {
    rules: {
      "react-hooks/exhaustive-deps": 1,
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/set-state-in-render": "off",
      "react-hooks/refs": "off",
      "react-hooks/preserve-manual-memoization": "off",
      "react-hooks/use-memo": "off",
    },
  },
  {
    files: ["**/*.ts", "**/*.tsx"],
    rules: {
      "@typescript-eslint/no-unused-vars": [
        1,
        { ignoreRestSiblings: true, argsIgnorePattern: "^_" },
      ],
    },
  },
];

export default eslintConfig;
