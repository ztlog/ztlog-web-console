import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    // 마이그레이션 전 SvelteKit 잔여 파일 (사용하지 않음)
    'src/lib/index.js',
    'src/lib/data/mock.js',
    'src/app.d.ts',
    'src/app.html',
  ]),
]);
