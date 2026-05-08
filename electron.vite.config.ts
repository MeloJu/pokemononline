import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    build: {
      outDir: resolve('dist/main'),
      lib: {
        entry: resolve('electron/main.ts')
      }
    }
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      outDir: resolve('dist/preload'),
      lib: {
        entry: resolve('electron/preload.ts')
      },
      rollupOptions: {
        output: {
          format: 'cjs',
          entryFileNames: 'preload.cjs'
        }
      }
    }
  },
  renderer: {
    root: resolve('src'),
    base: './',
    publicDir: resolve('public'),
    plugins: [react()],
    resolve: {
      alias: {
        '@': resolve('src')
      }
    },
    build: {
      outDir: resolve('dist/renderer'),
      rollupOptions: {
        input: resolve('src/index.html')
      }
    }
  }
})
