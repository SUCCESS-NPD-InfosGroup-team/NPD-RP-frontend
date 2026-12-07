
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',

    // Cargar los matchers de Testing Library
    setupFiles: './src/setupTests.ts',

    include: [
      'src/App.test.tsx',
      'src/config/**/*.test.ts',
      'src/components/usuarios/**/*.test.ts',
      'src/components/usuarios/**/*.test.tsx',
      'src/pages/Recursos/**/*.test.ts',
      'src/pages/Recursos/**/*.test.tsx',
      'src/pages/Auditoria/**/*.test.ts',
      'src/pages/Auditoria/**/*.test.tsx',
      'src/components/recursos/**/*.test.ts',
      'src/components/recursos/**/*.test.tsx',
      'src/components/auditoria/**/*.test.ts',
      'src/components/auditoria/**/*.test.tsx',
      'src/components/layout/**/*.test.ts',
      'src/components/layout/**/*.test.tsx',
      'src/components/arribos/**/*.test.ts',
      'src/components/arribos/**/*.test.tsx',
      'src/components/tablero/**/*.test.ts',
      'src/components/tablero/**/*.test.tsx',
      'src/hooks/**/*.test.ts',
      'src/hooks/**/*.test.tsx',
      'src/services/**/*.test.ts',
      'src/services/**/*.test.tsx',
      'src/auth/**/*.test.ts',
      'src/pages/ArribosProximos/**/*.test.ts',
      'src/pages/ArribosProximos/**/*.test.tsx',
      'src/pages/Usuarios/**/*.test.ts',
      'src/pages/Usuarios/**/*.test.tsx',
      'src/pages/Proyectos/**/*.test.ts',
      'src/pages/Proyectos/**/*.test.tsx',
      'src/components/proyectos/**/*.test.ts',
      'src/components/proyectos/**/*.test.tsx',
    ],

    // Excluir los tests de otros módulos
    exclude: [
      'node_modules',
      'src/pages/Tablero/**',
      'src/pages/Avisos/**',
      'src/pages/Vacaciones/**',
      'src/components/vacaciones/**',
      'src/components/avisos/**',
      'src/context/**',
      'src/App.test.tsx'
    ],

    // Cobertura: el lcov lo lee SonarCloud (ver sonar-project.properties).
    // Mantener `exclude` alineado con sonar.exclusions / sonar.coverage.exclusions.
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      reportsDirectory: './coverage',
      // Incluye también los archivos que ningún test importa (cuentan como 0%)
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/setupTests.ts',
        'src/test/**',
        'src/main.tsx',
        'src/vite-env.d.ts',
        'src/types/**',
        // Datos simulados para desarrollo, no lógica de la app
        'src/services/mocks/**',
        'src/services/mockData.ts',
        // Módulos fuera del alcance del equipo
        'src/pages/Tablero/**',
        'src/pages/Avisos/**',
        'src/pages/Usuarios/**',
        'src/pages/Vacaciones/**',
        'src/components/usuarios/**',
        'src/components/vacaciones/**',
        'src/components/avisos/**',
        'src/context/**',
      ],
      // Si la cobertura baja de 80%, `npm run test:coverage` falla (y con él el CI)
      thresholds: {
        lines: 80,
        statements: 80,
      },
    },
  }
});
