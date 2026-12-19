import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  basenameOf,
  buildDownloadQuery,
  contentDisposition,
  isPresentedData,
  isPresentedFile,
  mimeForName,
  parseCoordinates,
} from '../lib/coords.js';

test('parseCoordinates aceita coordenadas inteiras válidas', () => {
  assert.deepEqual(parseCoordinates('sessionId=s1&seq=12&index=0'), {
    sessionId: 's1',
    seq: 12,
    index: 0,
  });
});

test('parseCoordinates recusa coordenada inválida', () => {
  assert.equal(parseCoordinates('sessionId=s1&seq=1.5&index=0'), null);
  assert.equal(parseCoordinates('sessionId=s1&seq=-1&index=0'), null);
  assert.equal(parseCoordinates('sessionId=s1&index=0'), null);
  assert.equal(parseCoordinates('seq=1&index=0'), null);
  assert.equal(parseCoordinates('sessionId=s1&seq=99999999999999999&index=0'), null);
  assert.equal(parseCoordinates(''), null);
  assert.equal(parseCoordinates('sessionId=&seq=1&index=0'), null);
});

test('buildDownloadQuery codifica os parâmetros', () => {
  assert.equal(
    buildDownloadQuery({ sessionId: 's 1', seq: 2, index: 0 }),
    'sessionId=s+1&seq=2&index=0',
  );
});

test('basenameOf pega o último segmento com barra ou contrabarra', () => {
  assert.equal(basenameOf('/a/b/relatório.xlsx'), 'relatório.xlsx');
  assert.equal(basenameOf('pasta\\arquivo.pdf'), 'arquivo.pdf');
  assert.equal(basenameOf('solto.txt'), 'solto.txt');
});

test('contentDisposition traz filename* UTF-8 e fallback ASCII', () => {
  const value = contentDisposition('relatório 2026.xlsx');
  assert.ok(value.startsWith('attachment;'));
  assert.ok(value.includes("filename*=UTF-8''relat%C3%B3rio%202026.xlsx"));
  assert.ok(value.includes('filename="relat_rio 2026.xlsx"'));
});

test('mimeForName mapeia extensões comuns sem diferenciar caixa', () => {
  assert.equal(mimeForName('a.pdf'), 'application/pdf');
  assert.equal(mimeForName('A.PDF'), 'application/pdf');
  assert.equal(
    mimeForName('planilha.xlsx'),
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
  assert.equal(mimeForName('sem-extensao'), 'application/octet-stream');
  assert.equal(mimeForName('foto.PNG'), 'image/png');
});

test('validadores de evento apresentado aceitam só o formato esperado', () => {
  assert.equal(isPresentedFile({ path: 'a.pdf' }), true);
  assert.equal(isPresentedFile({ path: 'a.pdf', description: 'doc' }), true);
  assert.equal(isPresentedFile({ path: '' }), false);
  assert.equal(isPresentedFile({ path: 3 }), false);
  assert.equal(isPresentedFile(null), false);
  assert.equal(isPresentedData({ turn: 1, callId: 'c1', files: [] }), true);
  assert.equal(isPresentedData({ turn: 0, callId: 'c1', files: [] }), false);
  assert.equal(isPresentedData({ turn: 1, callId: 'c1', files: 'x' }), false);
});
