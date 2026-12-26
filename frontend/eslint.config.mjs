import { fixupConfigRules } from '@eslint/compat';
import core from 'eslint-config-next/core-web-vitals';
import typescript from 'eslint-config-next/typescript';
import prettier from 'eslint-config-prettier/flat';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import storybook from 'eslint-plugin-storybook';

const eslintConfig = [
  {
    ignores: ['public/**', '.next/**', 'storybook-static/**', 'next-env.d.ts'],
  },
  ...fixupConfigRules([...core, ...typescript]),
  prettier,
  {
    plugins: {
      'simple-import-sort': simpleImportSort,
    },
    rules: {
      /**
       * useEffect / useCallback / useMemo の依存配列漏れをエラーとして検出する。
       * VSCode で未保存のままでも赤波線が表示される。
       *
       * 注意: このルールは TypeScript の型情報を解析しないため、
       * props 経由で渡された RefObject や useState setter が
       * 安定参照であることを自動判別できない。
       * 意図的に除外する場合は以下のコメントをその useEffect の直前に付与すること:
       *   // eslint-disable-next-line react-hooks/exhaustive-deps -- <除外理由>
       */
      'react-hooks/exhaustive-deps': 'error',

      /** アンダースコアプレフィックスの変数は意図的な未使用となるため除外する */
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],

      /**
       * 型のみのインポートは import type を使用することを強制する。
       * バンドルサイズの最適化とインポート意図の明確化のため。
       */
      '@typescript-eslint/consistent-type-imports': [
        'warn',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],

      /**
       * console.log などの本番コードへの混入を警告する。
       * console.error / console.warn は許容する。
       */
      'no-console': ['warn', { allow: ['info', 'warn', 'error'] }],

      /**
       * import 文をアルファベット順で自動整列する。
       * グループ順: 副作用 → React/Next → 外部パッケージ → @/ エイリアス → 相対パス
       */
      'simple-import-sort/imports': [
        'warn',
        {
          groups: [
            // 副作用インポート（CSS など）
            ['^\\u0000'],
            // React / Next.js（フレームワークを先頭に）
            ['^react$', '^react/', '^react-dom', '^next$', '^next/'],
            // 外部パッケージ（@スコープ含む。ただし @/ は除く）
            ['^(?!@/)@?\\w'],
            // 内部エイリアス（@/ プレフィックス）
            ['^@/'],
            // 相対インポート
            ['^\\.'],
          ],
        },
      ],

      /** export 文もアルファベット順に整列する */
      'simple-import-sort/exports': 'warn',
    },
  },
  ...storybook.configs['flat/recommended'],
];

export default eslintConfig;
