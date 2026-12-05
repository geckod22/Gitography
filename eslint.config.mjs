import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['.agents/**', 'node_modules/**', 'dist/**', 'coverage/**', '.secrets/**', 'action/index.cjs'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['**/*.mjs', 'src/node/**/*.ts', 'src/action/**/*.ts'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['src/**/*.ts'],
    rules: { '@typescript-eslint/consistent-type-imports': 'error' },
  },
  {
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          group: ['node:*', '**/node/**', '**/action/**'],
          message: 'The core must not depend on Node/Action adapters.',
        }],
      }],
    },
  },
  {
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-globals': ['error', 'process', 'Buffer', 'window', 'document'],
      'no-restricted-imports': ['error', {
        patterns: [{
          group: ['node:*', '**/node/**', '**/action/**'],
          message: 'The core must remain independent of adapters and Node modules.',
        }],
      }],
    },
  },
);
