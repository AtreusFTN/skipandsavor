import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import obfuscatorPlugin from 'vite-plugin-javascript-obfuscator';

export default defineConfig({
  plugins: [
    react(),
    obfuscatorPlugin({
      include: ['src/**/*.ts', 'src/**/*.tsx', 'src/**/*.js'],
      exclude: [/node_modules/],
      apply: 'build',
      options: {
        compact: true,
        controlFlowFlattening: true,
        stringArray: true,
        stringArrayEncoding: ['base64'],
      },
    }),
  ],
  css: {
    modules: {
      generateScopedName: '[hash:base64:8]',
    },
  },
  build: {
    sourcemap: false,
  },
});
