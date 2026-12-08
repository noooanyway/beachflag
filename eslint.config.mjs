import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const eslintConfig = [
  {
    ignores: [
      ".next/**",
      ".next-e2e/**",
      ".local/**",
      "playwright-report/**",
      "test-results/**",
      "node_modules/**",
      "coverage/**",
      "dist/**",
      "prisma/generated/**"
    ]
  },
  ...nextCoreWebVitals,
  ...nextTypescript
];

export default eslintConfig;
