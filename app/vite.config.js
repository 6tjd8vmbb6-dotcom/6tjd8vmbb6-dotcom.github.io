import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const allowedFiles = ['.', '../국민체력100_성인_등급기준.csv', '../국민체력100_성인_3등급_신체조성.csv', '../또래비교표.csv', '../국민체력100_회원_측정기록.csv']
  .map((path) => fileURLToPath(new URL(path, import.meta.url)));

export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 5173, fs: { allow: allowedFiles } },
});
