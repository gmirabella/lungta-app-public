// Fuso con ora legale: i test sui bordi di settimana e mese devono attraversare un cambio d'ora.
process.env.TZ = 'Europe/Rome';

const { transformIgnorePatterns } = require('jest-expo/jest-preset');

module.exports = {
  preset: 'jest-expo',
  resolver: 'react-native-reanimated/jest/resolver',
  roots: ['<rootDir>/src', '<rootDir>/app', '<rootDir>/scripts'],
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/.claude/', '<rootDir>/worker/'],
  modulePathIgnorePatterns: ['<rootDir>/.claude/'],
  // @noble è distribuito solo come ESM: va trasformato come i pacchetti Expo.
  transformIgnorePatterns: transformIgnorePatterns.map(p => p.replace('(?!(.pnpm|', '(?!(.pnpm|@noble|three|')),
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  moduleNameMapper: {
    '^three$': '<rootDir>/node_modules/three/build/three.module.js',
    '^@/(.*)$': '<rootDir>/src/$1'
  }
};
