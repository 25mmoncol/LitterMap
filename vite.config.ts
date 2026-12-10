import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
	plugins: [sveltekit()],
	test: {
		include: ['tests/unit/**/*.{test,spec}.{js,ts}', 'src/lib/logic/**/*.{test,spec}.{js,ts}'],
		environment: 'node',
		passWithNoTests: true,
		alias: {
			$lib: resolve('./src/lib')
		}
	}
});
