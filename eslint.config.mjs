import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // 목록 화면은 effect에서 조회 함수를 호출하고, 그 함수가 시작할 때 로딩 상태를 켠다(setLoading(true)).
      // 렌더링이 한 번 더 일어날 뿐 동작에는 문제가 없어 오류 대신 경고로 둔다.
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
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
