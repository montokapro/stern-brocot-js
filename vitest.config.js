import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node', // logic.js never touches the DOM
    include: ['tests/**/*.test.js'],
  },
});
