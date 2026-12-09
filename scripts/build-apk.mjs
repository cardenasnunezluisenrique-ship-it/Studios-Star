import crypto from 'crypto';
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const ANDROID_DIR = path.join(ROOT_DIR, 'android-twa');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DOWNLOADS_DIR = path.join(PUBLIC_DIR, 'downloads');
const WELL_KNOWN_DIR = path.join(PUBLIC_DIR, '.well-known');

const JDK_PATH = process.env.JAVA_HOME || '/usr/lib/jvm/java-17-openjdk-amd64';
const ANDROID_SDK_PATH = process.env.ANDROID_HOME || '/opt/android-sdk';
const BUILD_TOOLS_DIR = path.join(ANDROID_SDK_PATH, 'build-tools', '36.1.0');
const PACKAGE_ID = 'com.studiosstar.app';
const APP_VERSION = '5.5.0';
const KEY_ALIAS = 'studiosstar';
const BUNDLED_WWW_DIR = path.join(ANDROID_DIR, 'app', 'src', 'main', 'assets', 'www');

function getOrCreateKeystorePassword(passFilePath) {
  if (fs.existsSync(passFilePath)) {
    const existing = fs.readFileSync(passFilePath, 'utf8').trim();
    if (existing.length >= 12) return existing;
  }
  const secret = crypto.randomBytes(18).toString('base64url');
  fs.writeFileSync(passFilePath, `${secret}\n`, { mode: 0o600 });
  return secret;
}

function ensureKeystoreAndAssetLinks() {
  fs.mkdirSync(ANDROID_DIR, { recursive: true });
  fs.mkdirSync(DOWNLOADS_DIR, { recursive: true });
  fs.mkdirSync(WELL_KNOWN_DIR, { recursive: true });

  const keystorePath = path.join(ANDROID_DIR, 'release.keystore');
  const passFilePath = path.join(ANDROID_DIR, '.keystore-pass');
  const password = getOrCreateKeystorePassword(passFilePath);
  const keytoolBin = path.join(JDK_PATH, 'bin', 'keytool');
  const env = { ...process.env, JAVA_HOME: JDK_PATH, ANDROID_HOME: ANDROID_SDK_PATH };

  if (!fs.existsSync(keystorePath)) {
    console.log('[keystore] Creating release keystore...');
    execFileSync(
      keytoolBin,
      [
        '-genkeypair',
        '-v',
        '-keystore',
        keystorePath,
        '-alias',
        KEY_ALIAS,
        '-keyalg',
        'RSA',
        '-keysize',
        '2048',
        '-validity',
        '10000',
        '-storepass',
        password,
        '-keypass',
        password,
        '-dname',
        'CN=Studios Star, OU=Mobile, O=Studios Star, C=MX',
      ],
      { stdio: 'inherit', env }
    );
  }

  const listOut = execFileSync(
    keytoolBin,
    ['-list', '-v', '-keystore', keystorePath, '-alias', KEY_ALIAS, '-storepass', password],
    { encoding: 'utf8', env }
  );
  const shaMatch = listOut.match(/SHA256:\s*([0-9A-Fa-f:]+)/);
  if (!shaMatch) {
    throw new Error('Could not extract SHA256 fingerprint from release.keystore');
  }
  const sha256 = shaMatch[1].toUpperCase();
  console.log('[keystore] Keystore SHA256:', sha256);

  const assetLinks = JSON.stringify(
    [
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: PACKAGE_ID,
          sha256_cert_fingerprints: [sha256],
        },
      },
    ],
    null,
    2
  );
  fs.writeFileSync(path.join(WELL_KNOWN_DIR, 'assetlinks.json'), `${assetLinks}\n`, 'utf8');
  fs.writeFileSync(path.join(ANDROID_DIR, 'assetlinks.json'), `${assetLinks}\n`, 'utf8');
}

function copyDirExcludingApk(srcDir, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (entry.name === 'downloads' || entry.name.endsWith('.apk')) continue;
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirExcludingApk(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function bundleWebAssets() {
  console.log('[bundle] Building Vite bundle for standalone Android APK...');
  execFileSync('npx', ['vite', 'build'], { cwd: ROOT_DIR, stdio: 'inherit' });
  const distDir = path.join(ROOT_DIR, 'dist');
  if (!fs.existsSync(distDir)) {
    throw new Error(`Missing Vite dist output at ${distDir}`);
  }
  fs.rmSync(BUNDLED_WWW_DIR, { recursive: true, force: true });
  copyDirExcludingApk(distDir, BUNDLED_WWW_DIR);
  console.log(`[bundle] Web assets copied into ${BUNDLED_WWW_DIR}`);
}

function compileAndroidRelease() {
  const env = { ...process.env, JAVA_HOME: JDK_PATH, ANDROID_HOME: ANDROID_SDK_PATH };
  execFileSync(
    './gradlew',
    ['assembleRelease', '--no-daemon', '--max-workers=1', '--console=plain'],
    {
      cwd: ANDROID_DIR,
      stdio: 'inherit',
      env,
    }
  );
}

function alignAndSign() {
  const keystorePath = path.join(ANDROID_DIR, 'release.keystore');
  const passFilePath = path.join(ANDROID_DIR, '.keystore-pass');
  const password = fs.readFileSync(passFilePath, 'utf8').trim();
  const unsignedApk = path.join(ANDROID_DIR, 'app/build/outputs/apk/release/app-release-unsigned.apk');
  const alignedApk = path.join(ANDROID_DIR, 'app-release-unsigned-aligned.apk');
  const signedApk = path.join(ANDROID_DIR, 'app-release-signed.apk');
  const publicApk = path.join(DOWNLOADS_DIR, 'StudiosStar.apk');

  if (!fs.existsSync(unsignedApk)) {
    throw new Error(`Missing unsigned APK at ${unsignedApk}`);
  }
  if (fs.existsSync(alignedApk)) fs.unlinkSync(alignedApk);
  if (fs.existsSync(signedApk)) fs.unlinkSync(signedApk);

  const zipalignBin = path.join(BUILD_TOOLS_DIR, 'zipalign');
  const apksignerBin = path.join(BUILD_TOOLS_DIR, 'apksigner');
  const env = { ...process.env, JAVA_HOME: JDK_PATH, ANDROID_HOME: ANDROID_SDK_PATH };

  execFileSync(zipalignBin, ['-f', '-p', '4', unsignedApk, alignedApk], { stdio: 'inherit', env });
  execFileSync(
    apksignerBin,
    [
      'sign',
      '--ks',
      keystorePath,
      '--ks-key-alias',
      KEY_ALIAS,
      '--ks-pass',
      `pass:${password}`,
      '--key-pass',
      `pass:${password}`,
      '--out',
      signedApk,
      alignedApk,
    ],
    { stdio: 'inherit', env }
  );
  execFileSync(apksignerBin, ['verify', '--verbose', signedApk], { stdio: 'inherit', env });

  fs.mkdirSync(DOWNLOADS_DIR, { recursive: true });
  fs.copyFileSync(signedApk, publicApk);
  const stats = fs.statSync(publicApk);

  console.log(
    JSON.stringify(
      {
        status: 'ok',
        packageId: PACKAGE_ID,
        version: APP_VERSION,
        apkPath: publicApk,
        apkSizeBytes: stats.size,
      },
      null,
      2
    )
  );
}

const mode = process.argv[2] || 'all';
if (mode === '--sign-only') {
  alignAndSign();
} else if (mode === '--bundle-only') {
  bundleWebAssets();
} else {
  bundleWebAssets();
  ensureKeystoreAndAssetLinks();
  compileAndroidRelease();
  alignAndSign();
}
