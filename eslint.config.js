import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      // Reglas orientadas al React Compiler (react-hooks v7): señalan patrones
      // establecidos en esta base (fetch→setState en efectos, Date.now() en
      // render) que funcionan correctamente sin el compilador. Se dejan como
      // aviso para nueva escritura sin bloquear el lint.
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/purity': 'warn',
      // catch (e) vacío documentado con comentario es aceptable
      'no-unused-vars': ['error', { caughtErrors: 'none', varsIgnorePattern: '^_' }],
    },
  },
  {
    // api/ son funciones serverless: se ejecutan en el servidor, no en el
    // navegador, así que tienen process.env y no llevan JSX ni hooks.
    files: ['api/**/*.js'],
    languageOptions: { globals: { ...globals.node, ...globals.serviceworker } },
    rules: { 'react-refresh/only-export-components': 'off' },
  },
  {
    // El Service Worker corre en su propio contexto global.
    files: ['public/sw.js'],
    languageOptions: { globals: globals.serviceworker },
  },
  {
    files: ['**/__tests__/**/*.js'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
])
