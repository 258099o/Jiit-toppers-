import assert from 'node:assert/strict';
import test from 'node:test';
import { toDrivePreviewUrl } from '../lib/drive-preview.mjs';

test('builds preview URLs for Drive files, folders and Docs', () => {
  assert.equal(toDrivePreviewUrl('https://drive.google.com/file/d/1AbCdEfGhIjK_lm-no/view?usp=sharing'), 'https://drive.google.com/file/d/1AbCdEfGhIjK_lm-no/preview');
  assert.equal(toDrivePreviewUrl('https://drive.google.com/open?id=1AbCdEfGhIjK'), 'https://drive.google.com/file/d/1AbCdEfGhIjK/preview');
  assert.equal(toDrivePreviewUrl('https://drive.google.com/drive/folders/1AbCdEfGhIjK?usp=sharing'), 'https://drive.google.com/embeddedfolderview?id=1AbCdEfGhIjK#list');
  assert.equal(toDrivePreviewUrl('https://docs.google.com/document/d/1AbCdEfGhIjK/edit'), 'https://docs.google.com/document/d/1AbCdEfGhIjK/preview');
});

test('refuses anything that is not a Google file link', () => {
  assert.equal(toDrivePreviewUrl('http://drive.google.com/file/d/1AbCdEfGhIjK/view'), null);
  assert.equal(toDrivePreviewUrl('https://evil.example/file/d/1AbCdEfGhIjK/view'), null);
  assert.equal(toDrivePreviewUrl('https://drive.google.com.evil.example/file/d/1AbCdEfGhIjK/view'), null);
  assert.equal(toDrivePreviewUrl('https://user:pw@drive.google.com/file/d/1AbCdEfGhIjK/view'), null);
  assert.equal(toDrivePreviewUrl('https://drive.google.com/file/d/<script>/view'), null);
  assert.equal(toDrivePreviewUrl('not a url'), null);
});
