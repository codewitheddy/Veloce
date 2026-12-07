/**
 * cPanel Deployment Packaging Automation Script
 * 
 * Automatically builds the production frontend & server bundle, validates configurations,
 * and packages ready-to-upload ZIP archives and folders into `cpanel_deploy/`.
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUTPUT_DIR = path.join(ROOT_DIR, 'cpanel_deploy');

function log(msg) {
  console.log(`\x1b[36m[cPanel Packager]\x1b[0m ${msg}`);
}

function success(msg) {
  console.log(`\x1b[32m✔ ${msg}\x1b[0m`);
}

function warn(msg) {
  console.log(`\x1b[33m⚠ ${msg}\x1b[0m`);
}

function error(msg) {
  console.error(`\x1b[31m✖ ${msg}\x1b[0m`);
}

function copyRecursive(src, dest, ignoreList = []) {
  if (!fs.existsSync(src)) return;
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    if (!fs.existsSync(dest)) {
      fs.mkdirSync(dest, { recursive: true });
    }
    const entries = fs.readdirSync(src);
    for (const entry of entries) {
      if (ignoreList.includes(entry)) continue;
      copyRecursive(path.join(src, entry), path.join(dest, entry), ignoreList);
    }
  } else {
    fs.copyFileSync(src, dest);
  }
}

function zipDirectory(sourceDir, outPath) {
  if (fs.existsSync(outPath)) {
    try {
      fs.unlinkSync(outPath);
    } catch (_) {}
  }

  log(`Compressing ${path.basename(outPath)}...`);
  try {
    if (process.platform === 'win32') {
      const resolvedSrc = path.resolve(sourceDir).replace(/'/g, "''");
      const resolvedOut = path.resolve(outPath).replace(/'/g, "''");
      const cmd = `powershell -NoProfile -Command "Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::CreateFromDirectory('${resolvedSrc}', '${resolvedOut}')"`;
      execSync(cmd, { stdio: 'pipe' });
    } else {
      const cmd = `cd "${sourceDir}" && zip -r -q "${outPath}" ./* ./.htaccess 2>/dev/null || zip -r -q "${outPath}" ./*`;
      execSync(cmd, { stdio: 'pipe' });
    }
    const stat = fs.statSync(outPath);
    success(`Generated ${path.basename(outPath)} (${(stat.size / 1024 / 1024).toFixed(2)} MB)`);
  } catch (err) {
    warn(`Could not create ZIP automatically (${err.message}). The uncompressed directory is available in ${sourceDir}`);
  }
}

async function run() {
  console.log('\n======================================================');
  console.log('🚀 Preparing Ropenix Collections for cPanel Deployment');
  console.log('======================================================\n');

  // Step 1: Run Production Build
  log('Running production frontend build (vite build)...');
  try {
    execSync('npx vite build', { cwd: ROOT_DIR, stdio: 'inherit', shell: true });
    success('Frontend build completed successfully.');
  } catch (err) {
    error(`Frontend build failed: ${err.message}`);
    process.exit(1);
  }

  log('Building server bundle (esbuild)...');
  try {
    execSync('npx esbuild server.ts --bundle --platform=node --format=cjs --packages=external --sourcemap --outfile=dist/server.cjs', { cwd: ROOT_DIR, stdio: 'inherit', shell: true });
    success('Server bundle built successfully.');
  } catch (err) {
    warn(`Server bundle note: ${err.message}`);
  }

  // Step 2: Ensure cpanel_deploy directory exists and is clean
  if (fs.existsSync(OUTPUT_DIR)) {
    fs.rmSync(OUTPUT_DIR, { recursive: true, force: true });
  }
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  // ---------------------------------------------------------------------------
  // Bundle 1: Node.js Full-Stack Application (Recommended for cPanel Node App)
  // ---------------------------------------------------------------------------
  log('Packaging Bundle 1: Node.js Full-Stack App...');
  const nodeDir = path.join(OUTPUT_DIR, 'node_fullstack');
  fs.mkdirSync(nodeDir, { recursive: true });

  // Copy dist
  copyRecursive(path.join(ROOT_DIR, 'dist'), path.join(nodeDir, 'dist'));
  // Also copy server.cjs to root of nodeDir for setups pointing directly to server.cjs
  if (fs.existsSync(path.join(ROOT_DIR, 'dist', 'server.cjs'))) {
    fs.copyFileSync(path.join(ROOT_DIR, 'dist', 'server.cjs'), path.join(nodeDir, 'server.cjs'));
  }
  if (fs.existsSync(path.join(ROOT_DIR, 'dist', 'server.cjs.map'))) {
    fs.copyFileSync(path.join(ROOT_DIR, 'dist', 'server.cjs.map'), path.join(nodeDir, 'server.cjs.map'));
  }
  // Copy public
  copyRecursive(path.join(ROOT_DIR, 'public'), path.join(nodeDir, 'public'));
  // Copy app.cjs (cPanel Passenger startup file)
  if (fs.existsSync(path.join(ROOT_DIR, 'app.cjs'))) {
    fs.copyFileSync(path.join(ROOT_DIR, 'app.cjs'), path.join(nodeDir, 'app.cjs'));
  }
  // Copy package.json & package-lock.json
  if (fs.existsSync(path.join(ROOT_DIR, 'package.json'))) {
    fs.copyFileSync(path.join(ROOT_DIR, 'package.json'), path.join(nodeDir, 'package.json'));
  }
  if (fs.existsSync(path.join(ROOT_DIR, 'package-lock.json'))) {
    fs.copyFileSync(path.join(ROOT_DIR, 'package-lock.json'), path.join(nodeDir, 'package-lock.json'));
  }
  // Copy .htaccess to root of node app
  if (fs.existsSync(path.join(ROOT_DIR, 'public', '.htaccess'))) {
    fs.copyFileSync(path.join(ROOT_DIR, 'public', '.htaccess'), path.join(nodeDir, '.htaccess'));
  }
  // Copy .env.cpanel.example as .env.example
  if (fs.existsSync(path.join(ROOT_DIR, '.env.cpanel.example'))) {
    fs.copyFileSync(path.join(ROOT_DIR, '.env.cpanel.example'), path.join(nodeDir, '.env.example'));
  }
  // Copy seed sqlite database if available
  if (fs.existsSync(path.join(ROOT_DIR, 'veloce.sqlite'))) {
    fs.copyFileSync(path.join(ROOT_DIR, 'veloce.sqlite'), path.join(nodeDir, 'veloce.sqlite'));
  }
  // Copy .cpanel.yml if available
  if (fs.existsSync(path.join(ROOT_DIR, '.cpanel.yml'))) {
    fs.copyFileSync(path.join(ROOT_DIR, '.cpanel.yml'), path.join(nodeDir, '.cpanel.yml'));
  }
  // Ensure public/uploads exists in bundle
  const uploadsDir = path.join(nodeDir, 'public', 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  fs.writeFileSync(path.join(uploadsDir, '.gitkeep'), '');

  // Ensure tmp/restart.txt exists for Phusion Passenger zero-downtime restarts
  const tmpDir = path.join(nodeDir, 'tmp');
  if (!fs.existsSync(tmpDir)) {
    fs.mkdirSync(tmpDir, { recursive: true });
  }
  fs.writeFileSync(path.join(tmpDir, 'restart.txt'), '');

  // Generate primary and alias zips
  const ropenixFullstackZip = path.join(OUTPUT_DIR, 'ropenix_node_fullstack.zip');
  zipDirectory(nodeDir, ropenixFullstackZip);
  if (fs.existsSync(ropenixFullstackZip)) {
    fs.copyFileSync(ropenixFullstackZip, path.join(OUTPUT_DIR, 'veloce_node_fullstack.zip'));
  }

  // ---------------------------------------------------------------------------
  // Bundle 2: Static SPA Frontend (For direct extraction into public_html)
  // ---------------------------------------------------------------------------
  log('Packaging Bundle 2: Static SPA Frontend...');
  const staticDir = path.join(OUTPUT_DIR, 'static_spa');
  fs.mkdirSync(staticDir, { recursive: true });

  copyRecursive(path.join(ROOT_DIR, 'dist'), staticDir);
  // Ensure .htaccess is in the static folder
  if (fs.existsSync(path.join(ROOT_DIR, 'public', '.htaccess'))) {
    fs.copyFileSync(path.join(ROOT_DIR, 'public', '.htaccess'), path.join(staticDir, '.htaccess'));
  }
  // Ensure .cpanel.yml is in the static folder
  if (fs.existsSync(path.join(ROOT_DIR, '.cpanel.yml'))) {
    fs.copyFileSync(path.join(ROOT_DIR, '.cpanel.yml'), path.join(staticDir, '.cpanel.yml'));
  }
  // Ensure static catalog feeds are copied to root of static bundle
  ['meta-catalog.csv', 'meta-catalog.xml'].forEach(feedFile => {
    const srcFeed = path.join(ROOT_DIR, 'public', feedFile);
    if (fs.existsSync(srcFeed)) {
      fs.copyFileSync(srcFeed, path.join(staticDir, feedFile));
    }
  });
  // Ensure uploads directory exists and all uploaded images are bundled into static bundle
  const staticUploadsDir = path.join(staticDir, 'uploads');
  if (!fs.existsSync(staticUploadsDir)) {
    fs.mkdirSync(staticUploadsDir, { recursive: true });
  }
  const srcUploadsDir = path.join(ROOT_DIR, 'public', 'uploads');
  if (fs.existsSync(srcUploadsDir)) {
    copyRecursive(srcUploadsDir, staticUploadsDir);
  }
  fs.writeFileSync(path.join(staticUploadsDir, '.gitkeep'), '');

  const ropenixStaticZip = path.join(OUTPUT_DIR, 'ropenix_static_spa.zip');
  zipDirectory(staticDir, ropenixStaticZip);
  if (fs.existsSync(ropenixStaticZip)) {
    fs.copyFileSync(ropenixStaticZip, path.join(OUTPUT_DIR, 'veloce_static_spa.zip'));
  }

  // Copy deployment documentation into cpanel_deploy
  if (fs.existsSync(path.join(ROOT_DIR, 'CPANEL_DEPLOYMENT.md'))) {
    fs.copyFileSync(path.join(ROOT_DIR, 'CPANEL_DEPLOYMENT.md'), path.join(OUTPUT_DIR, 'DEPLOYMENT_GUIDE.md'));
  }

  console.log('\n======================================================');
  console.log('🎉 cPanel Deployment Packages Ready in cpanel_deploy/');
  console.log('======================================================\n');
  console.log('📁 Generated Archives (100% Unified Node.js Stack):');
  console.log('  1. ropenix_node_fullstack.zip  -> Full Node.js Fullstack App (cPanel Setup Node.js App)');
  console.log('  2. ropenix_static_spa.zip       -> Pure Static SPA (Drop into public_html)');
  console.log('\n📖 Refer to CPANEL_DEPLOYMENT.md / DEPLOYMENT_GUIDE.md for step-by-step instructions.\n');
}

run().catch((err) => {
  error(`Packaging failed: ${err.message}`);
  process.exit(1);
});
