import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite-plus'
import contentCollections from '@content-collections/vite'
import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'

export default defineConfig({
  base: '/aboutme/',
  plugins: [
    contentCollections(),
    tailwindcss(),
    tanstackStart({
      prerender: {
        enabled: true,
        crawlLinks: true,
        autoSubfolderIndex: true,
        failOnError: true,
      },
    }),
    viteReact(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      'content-collections': fileURLToPath(
        new URL('./.content-collections/generated', import.meta.url),
      ),
    },
  },
  fmt: {
    ignorePatterns: [
      'dist/**',
      '.tanstack/**',
      '.content-collections/**',
      'src/routeTree.gen.ts',
      'src/content/**',
    ],
    singleQuote: true,
    semi: false,
    printWidth: 100,
  },
  lint: {
    ignorePatterns: ['dist/**', '.tanstack/**', '.content-collections/**', 'src/routeTree.gen.ts'],
    options: {
      typeAware: false,
    },
  },
})
