import js from "@eslint/js"
import eslintConfigPrettier from "eslint-config-prettier"
import nextPlugin from "@next/eslint-plugin-next"
import globals from "globals"
import react from "eslint-plugin-react"
import reactHooks from "eslint-plugin-react-hooks"
import tseslint from "typescript-eslint"

export default tseslint.config(
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "out/**",
      "public/**",
      "scripts/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  eslintConfigPrettier,
  {
    files: ["**/*.{ts,tsx}"],
    plugins: {
      react,
      "react-hooks": reactHooks,
      "@next/next": nextPlugin,
    },
    settings: {
      react: { version: "detect" },
    },
    languageOptions: {
      ecmaVersion: 2022,
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs["core-web-vitals"].rules,

      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": "off",

      "no-restricted-syntax": [
        "warn",
        {
          selector: 'ImportDeclaration[source.value="react"] > ImportNamespaceSpecifier',
          message:
            'Use named imports from "react" (e.g. import { useState } from "react") instead of import * as React.',
        },
      ],

      "func-style": ["warn", "expression", { allowArrowFunctions: true }],
      "prefer-arrow-callback": ["warn", { allowNamedFunctions: false }],
      "react/function-component-definition": [
        "warn",
        {
          namedComponents: "arrow-function",
          unnamedComponents: "arrow-function",
        },
      ],

      "no-restricted-imports": [
        "warn",
        {
          patterns: [
            {
              group: ["@/hooks/use*", "@/hooks/use-*", "@/hooks/api", "@/hooks/api/*"],
              message: "Import from `@/hooks` instead.",
            },
            {
              group: ["@/redux/slices/*"],
              message: "Import from `@/redux/slices` instead.",
            },
            {
              group: [
                "@/constants/*-constant",
                "@/constants/assets-constant",
                "@/constants/endpoints-constant",
                "@/constants/query-keys-constant",
                "@/constants/routes-constant",
              ],
              message: "Import from `@/constants` instead.",
            },
            {
              group: ["@/components/ui/*"],
              message: "Import from `@/components/ui` instead.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/components/ui/**/*.{ts,tsx}"],
    rules: { "no-restricted-imports": "off" },
  }
)
