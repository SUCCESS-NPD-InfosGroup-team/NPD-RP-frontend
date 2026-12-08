import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
    exclude: [
      '**/node_modules/**',
      'e2e/**',
      '**/dist/**',
      '**/.{idea,git,cache,output,temp}/**',
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      reportsDirectory: './coverage',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'node_modules/**',
        '**/*.test.ts',
        '**/*.test.tsx',
        '**/*.types.ts',
        '**/*.d.ts',
        'src/main.tsx',
        'src/vite-env.d.ts',
        'src/setupTests.ts',
        'src/test/**',
        'src/types/**',
        'src/services/mocks/**',
        'src/services/mockData.ts',
        'src/pages/Tablero/**',
        'src/pages/Avisos/**',
        'src/pages/Usuarios/**',
        'src/pages/Vacaciones/**',
        'src/components/vacaciones/**',
        'src/components/avisos/**',
        'src/components/usuarios/**',
        'src/context/**',
      ],
      thresholds: {
        lines: 80,
        statements: 80,
      },
    },
  },
});