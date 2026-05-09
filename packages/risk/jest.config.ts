import type { Config } from 'jest';

const config: Config = {
  testEnvironment: 'node',
  transform: {
    '^.+\\.tsx?$': ['ts-jest', { tsconfig: 'tsconfig.json' }],
  },
  testMatch: ['**/__tests__/**/*.spec.ts'],
  collectCoverageFrom: ['src/**/*.ts', '!src/index.ts', '!src/**/*.interface.ts'],
  coverageThreshold: {
    global: { lines: 90, branches: 85, functions: 90 },
  },
  moduleNameMapper: {
    '^@skyroad/core$': '<rootDir>/../core/dist/index.js',
  },
};

export default config;
