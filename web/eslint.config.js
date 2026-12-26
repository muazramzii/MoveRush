import js from '@eslint/js';
import ts from 'typescript-eslint';

export default ts.config(
  { ignores: ['dist', 'release', 'public', 'node_modules'] },
  js.configs.recommended,
  {
    files: ['**/*.ts'],
    extends: [ts.configs.strictTypeChecked],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      // Array lookups are checked by the compiler, so an exclamation mark is a decision and not an accident.
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
      'max-lines': ['error', 300]
    }
  },
  {
    files: ['**/*.mjs', '**/*.js'],
    languageOptions: { globals: { Buffer: 'readonly', process: 'readonly', console: 'readonly', URL: 'readonly', fetch: 'readonly', setTimeout: 'readonly' } }
  },
  {
    // These run inside the page.
    files: ['scripts/pictures.mjs', 'e2e/scenarios.mjs', 'e2e/run.mjs', 'e2e/drawn-camera.js'],
    languageOptions: {
      globals: Object.fromEntries(
        ['window', 'document', 'localStorage', 'performance', 'navigator', 'innerWidth', 'innerHeight', 'Event', 'KeyboardEvent', 'DOMException', 'AudioNode', 'AudioDestinationNode', 'AudioBufferSourceNode', 'AnalyserNode'].map(name => [name, 'readonly'])
      )
    }
  }
);
