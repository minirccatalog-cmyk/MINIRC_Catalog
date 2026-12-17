import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
export default defineConfig({ plugins: [react()], build: { rollupOptions: { input: { catalog: resolve(process.cwd(),'index.html'), admin: resolve(process.cwd(),'admin/index.html') } } } });
