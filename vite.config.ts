import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  // Relative base so the static build works from any sub-path (GitHub Pages, etc.).
  base: './',
  test: {
    // Covers src/**/*.test.tsx as required, plus the plain TypeScript unit tests (*.test.ts).
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'node',
  },
});
