// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // A value read before the line that makes it: the screen breaks the moment it opens, and nothing else notices.
    files: ['**/*.{js,jsx,cjs}'],
    rules: { 'no-use-before-define': ['error', { functions: false, classes: false, variables: false }] },
  },
  {
    // The tests and the checks on GitHub run in node, not in the app.
    files: ['tests/**/*.cjs', '.github/**/*.cjs'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: { __dirname: 'readonly', __filename: 'readonly', Buffer: 'readonly' },
    },
  },
]);
