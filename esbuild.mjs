import * as esbuild from 'esbuild';

const isWatch = process.argv.includes('--watch');
const isTest = process.argv.includes('--test');

const extensionConfig = {
  entryPoints: ['src/extension.ts'],
  bundle: true,
  external: ['vscode'],
  format: 'cjs',
  platform: 'node',
  outfile: 'dist/extension.js',
  sourcemap: true,
};

const testConfig = {
  entryPoints: ['test/*.test.ts'],
  bundle: true,
  external: ['vscode'],
  format: 'cjs',
  platform: 'node',
  outdir: 'out-test',
  sourcemap: true,
};

async function main() {
  const config = isTest ? testConfig : extensionConfig;
  if (isWatch) {
    const ctx = await esbuild.context(config);
    await ctx.watch();
  } else {
    await esbuild.build(config);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
