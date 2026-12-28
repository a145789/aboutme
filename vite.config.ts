import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite-plus'
import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { articlesPlugin } from './scripts/articles-plugin'

export default defineConfig({
  base: '/aboutme/',
  plugins: [
    articlesPlugin(),
    tailwindcss(),
    tanstackStart({
      prerender: {
        enabled: true,
        crawlLinks: true,
        autoSubfolderIndex: true,
        failOnError: true,
      },
    }),
    viteReact({ compiler: true }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  fmt: {
    ignorePatterns: ['dist/**', '.tanstack/**', 'src/routeTree.gen.ts', 'src/content/**'],
    singleQuote: true,
    semi: false,
    printWidth: 100,
  },
  lint: {
    ignorePatterns: ['dist/**', '.tanstack/**', 'src/routeTree.gen.ts'],
    plugins: ['eslint', 'typescript', 'unicorn', 'oxc', 'react'],
    options: {
      typeAware: true,
      typeCheck: true,
    },
  },
})
