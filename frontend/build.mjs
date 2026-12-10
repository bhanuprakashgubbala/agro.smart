import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import esbuild from 'esbuild';

const distDir = path.resolve('dist');
const assetsDir = path.join(distDir, 'assets');
const imagesOutDir = path.join(assetsDir, 'images');
fs.mkdirSync(imagesOutDir, { recursive: true });

// 0. Copy generated local visual assets if present
const srcImagesDir = path.resolve('src/assets');
if (fs.existsSync(srcImagesDir)) {
  for (const file of fs.readdirSync(srcImagesDir)) {
    if (/\.(png|jpg|jpeg|webp|svg)$/i.test(file)) {
      fs.copyFileSync(path.join(srcImagesDir, file), path.join(imagesOutDir, file));
    }
  }
}

// 1. Bundle React + Recharts + Lucide + Leaflet JS & CSS via esbuild
await esbuild.build({
  entryPoints: ['src/main.jsx'],
  bundle: true,
  minify: true,
  sourcemap: false,
  format: 'esm',
  jsx: 'automatic',
  loader: { '.png': 'dataurl', '.svg': 'dataurl', '.jpg': 'dataurl', '.webp': 'dataurl' },
  outfile: path.join(assetsDir, 'index.js'),
  define: {
    'process.env.NODE_ENV': '"production"',
    '__AGRO_API_URL__': JSON.stringify(process.env.VITE_API_URL || ''),
  },
});

// 2. Compile Tailwind CSS
const rawCss = fs.readFileSync('src/index.css', 'utf8');
const twInput = rawCss.replace(/@import\s+['"]leaflet\/dist\/leaflet\.css['"];?\s*/g, '');
fs.writeFileSync(path.join(distDir, '_tw_input.css'), twInput);
execSync(`npx tailwindcss -i "${path.join(distDir, '_tw_input.css')}" -o "${path.join(distDir, '_tw_out.css')}" --minify`, {
  stdio: 'inherit',
});
const esbuildCssPath = path.join(assetsDir, 'index.css');
const leafletAndEsbuildCss = fs.existsSync(esbuildCssPath) ? fs.readFileSync(esbuildCssPath, 'utf8') : '';
const twOut = fs.readFileSync(path.join(distDir, '_tw_out.css'), 'utf8');
fs.writeFileSync(esbuildCssPath, `${leafletAndEsbuildCss}\n${twOut}`);
fs.rmSync(path.join(distDir, '_tw_input.css'));
fs.rmSync(path.join(distDir, '_tw_out.css'));

// 3. Generate production dist/index.html
const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>AGROCONNECT – Smart Remote Agriculture Management</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
    <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🌾</text></svg>" />
    <link rel="stylesheet" href="/assets/index.css" />
  </head>
  <body class="bg-topo antialiased">
    <div id="root"></div>
    <script type="module" src="/assets/index.js"></script>
  </body>
</html>
`;
fs.writeFileSync(path.join(distDir, 'index.html'), html);
fs.writeFileSync(path.join(distDir, '_redirects'), '/* /index.html 200\n');
console.log('Built AGROCONNECT frontend -> dist/ successfully.');
