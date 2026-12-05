import js from '@eslint/js';
import globals from 'globals';
import vitest from '@vitest/eslint-plugin';

export default [
  { ignores: ['node_modules/', 'dist/'] },
  js.configs.recommended,
  {
    files: ['src/**/*.js'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['eslint.config.js', 'vitest.config.js'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['tests/**/*.js'],
    plugins: { vitest },
    rules: { ...vitest.configs.recommended.rules },
  },
];
