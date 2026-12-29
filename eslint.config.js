import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

/**
 * As camadas só podem olhar para baixo:
 * core < domain < engine < content < state < scene / ui < App
 * Se um import quebrar essa ordem, o lint avisa.
 */
const layer = (folder, forbidden, extra = []) => ({
  files: [`src/${folder}/**/*.{ts,tsx}`],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            group: [...forbidden.map((name) => `@/${name}/*`), ...extra],
            message: `A camada "${folder}" não pode depender disso. Veja docs/ARQUITETURA.md.`,
          },
        ],
      },
    ],
  },
});

const NO_REACT = ['react', 'react-dom', '@react-three/*', 'zustand'];

export default defineConfig([
  { ignores: ['dist', 'node_modules', 'tools'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  reactHooks.configs.flat['recommended-latest'],
  {
    rules: {
      // o motor 3D altera objetos do Three.js a cada quadro, e isso é proposital
      'react-hooks/immutability': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  layer(
    'core',
    ['domain', 'engine', 'content', 'state', 'scene', 'ui'],
    ['three', 'three/*', ...NO_REACT],
  ),
  layer('domain', ['engine', 'content', 'state', 'scene', 'ui'], ['three', 'three/*', ...NO_REACT]),
  layer('engine', ['content', 'state', 'scene', 'ui'], NO_REACT),
  layer('content', ['state', 'scene', 'ui'], NO_REACT),
  layer('state', ['ui']),
  layer('scene', ['ui']),
  layer('ui', ['scene']),
]);
