import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
export default defineConfig({
    plugins: [react()],
    // fs.allow: the landing-page test reads the backend factor registry to check the
    // displayed factors match it. Only that public data folder is added.
    server: { port: 3000, strictPort: true, fs: { allow: ['.', '../backend/data/emission_factors'] } },
    test: { environment: 'jsdom', setupFiles: './src/test/setup.ts' },
});
