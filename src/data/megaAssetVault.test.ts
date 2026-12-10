import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXTERNAL_ASSET_SOURCES,
  VAULT_BGM_LIBRARY,
  VAULT_EMOJIS,
  VAULT_MOTION_GRAPHICS,
  VAULT_SFX_LIBRARY,
  encodePcm16Wav,
  synthesizeBgmSamples,
  synthesizeSfxSamples,
} from './megaAssetVault';

test('Offline mega starter vault provides exact 100 items in every category with unique IDs', () => {
  assert.equal(VAULT_MOTION_GRAPHICS.length, 100);
  assert.equal(VAULT_EMOJIS.length, 100);
  assert.equal(VAULT_SFX_LIBRARY.length, 100);
  assert.equal(VAULT_BGM_LIBRARY.length, 100);

  assert.equal(new Set(VAULT_MOTION_GRAPHICS.map((x) => x.id)).size, 100);
  assert.equal(new Set(VAULT_EMOJIS.map((x) => x.id)).size, 100);
  assert.equal(new Set(VAULT_SFX_LIBRARY.map((x) => x.id)).size, 100);
  assert.equal(new Set(VAULT_BGM_LIBRARY.map((x) => x.id)).size, 100);
});

test('External 4K asset source directory includes Mixkit, Velosofy, and all screenshot sites', () => {
  const joined = EXTERNAL_ASSET_SOURCES.map((s) => `${s.name} ${s.url}`.toLowerCase()).join(' | ');
  for (const domain of [
    'mixkit.co',
    'velosofy.com',
    'ineedfx.com',
    'texturelabs',
    'premiumbeat.com',
    'vecteezy.com',
    'shareae.com',
    'vfxdownload.net',
    'videoeffects.com',
    'pond5.com',
    'gfxdownload.com',
  ]) {
    assert.ok(joined.includes(domain), `Expected source site ${domain}`);
  }
});

test('Offline SFX and BGM synthesizers produce valid PCM-16 RIFF/WAVE binary headers', () => {
  const sfxSamples = synthesizeSfxSamples(VAULT_SFX_LIBRARY[0], 22050);
  const sfxWav = encodePcm16Wav(sfxSamples, 22050);
  assert.equal(String.fromCharCode(...sfxWav.slice(0, 4)), 'RIFF');
  assert.equal(String.fromCharCode(...sfxWav.slice(8, 12)), 'WAVE');
  assert.ok(sfxWav.byteLength > 1000);

  const bgmSamples = synthesizeBgmSamples(VAULT_BGM_LIBRARY[0], 2, 22050);
  const bgmWav = encodePcm16Wav(bgmSamples, 22050);
  assert.equal(String.fromCharCode(...bgmWav.slice(0, 4)), 'RIFF');
  assert.equal(String.fromCharCode(...bgmWav.slice(8, 12)), 'WAVE');
  assert.ok(bgmWav.byteLength > 44000);
});
