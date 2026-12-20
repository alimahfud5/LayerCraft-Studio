import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CONVERSION_SETTINGS,
  analyzeSvgOutput,
  buildGrayscalePalette,
  buildImageTracerOptions,
  buildSvgFilename,
  clampConversionSettings,
  classifyUploadFile,
  convertSvgToOutlineOnly,
  ensureResponsiveViewBox,
  formatBytes,
  stripBackgroundPaths,
} from './converterEngine';

test('classifies JPG, PNG, WebP, PDF, and unsupported files accurately', () => {
  assert.equal(classifyUploadFile('foto.JPG', 'image/jpeg'), 'image');
  assert.equal(classifyUploadFile('logo.png', 'image/png'), 'image');
  assert.equal(classifyUploadFile('banner.webp', 'image/webp'), 'image');
  assert.equal(classifyUploadFile('dokumen.pdf', 'application/pdf'), 'pdf');
  assert.equal(classifyUploadFile('laporan.PDF', ''), 'pdf');
  assert.equal(classifyUploadFile('catatan.txt', 'text/plain'), 'unsupported');
  assert.equal(classifyUploadFile('arsip.zip', 'application/zip'), 'unsupported');
});

test('builds safe .svg output filenames for single images and multi-page PDFs', () => {
  assert.equal(buildSvgFilename('Logo Utama (2026).png'), 'Logo-Utama-2026.svg');
  assert.equal(buildSvgFilename('surat masuk.pdf', 1, 1), 'surat-masuk.svg');
  assert.equal(buildSvgFilename('surat masuk.pdf', 2, 5), 'surat-masuk-hal-2.svg');
});

test('clamps conversion settings safely and builds ImageTracer options per mode', () => {
  const clamped = clampConversionSettings({
    ...DEFAULT_CONVERSION_SETTINGS,
    numberOfColors: 500,
    smoothness: -1,
    minDetail: 999,
    blurRadius: 10,
    scale: 9,
  });
  assert.equal(clamped.numberOfColors, 64);
  assert.equal(clamped.smoothness, 0.1);
  assert.equal(clamped.minDetail, 60);
  assert.equal(clamped.blurRadius, 5);
  assert.equal(clamped.scale, 3);

  const bwOpts = buildImageTracerOptions({ ...DEFAULT_CONVERSION_SETTINGS, mode: 'bw' });
  assert.equal(bwOpts.numberofcolors, 2);
  assert.equal(bwOpts.colorsampling, 0);

  const grayPal = buildGrayscalePalette(4);
  assert.equal(grayPal.length, 4);
  assert.equal(grayPal[0].r, 0);
  assert.equal(grayPal[3].r, 255);
});

test('ensures viewBox, strips background paths, converts outlines, and analyzes stats', () => {
  const raw = `<svg width="200" height="100"><path fill="rgb(255,255,255)" d="M0 0h200v100H0z" /><path fill="rgb(15,82,186)" d="M10 10h40v40H10z" /><path fill="rgb(231,207,100)" d="M60 10h40v40H60z" /></svg>`;

  const normalized = ensureResponsiveViewBox(raw, 200, 100);
  assert.match(normalized, /xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.match(normalized, /viewBox="0 0 200 100"/);

  const transparent = stripBackgroundPaths(normalized, 'rgb(255,255,255)');
  assert.doesNotMatch(transparent, /rgb\(255,255,255\)/);
  assert.match(transparent, /rgb\(15,82,186\)/);

  const stats = analyzeSvgOutput(transparent, 200, 100, 42);
  assert.equal(stats.pathCount, 2);
  assert.equal(stats.colorCount, 2);
  assert.equal(stats.width, 200);
  assert.equal(stats.height, 100);
  assert.equal(stats.durationMs, 42);

  const outline = convertSvgToOutlineOnly(transparent, 2);
  assert.match(outline, /fill="none"/);
  assert.match(outline, /stroke="rgb\(15,82,186\)"/);
  assert.match(outline, /stroke-width="2"/);
});

test('formats byte sizes cleanly', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(2 * 1024 * 1024), '2.00 MB');
});
