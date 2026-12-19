import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createPresentDownloadHandler } from '../lib/download-route.js';

const BYTES = Buffer.from('conteúdo binário de teste');

/** Dependências falsas com um evento apresentado conhecido. */
function fakeDeps(overrides = {}) {
  return {
    readEvent: async ({ sessionId, seq }) =>
      sessionId === 's1' && seq === 2
        ? {
            target: {
              type: 'deliverables/presented',
              data: {
                turn: 1,
                callId: 'c1',
                files: [{ path: 'pasta/relatório.xlsx' }],
              },
            },
          }
        : { target: { type: 'outro', data: {} } },
    scopeOf: async (sessionId) => (sessionId === 's1' ? { sessionId } : undefined),
    stat: async () => ({ absolutePath: '/virtual/relatório.xlsx', bytes: BYTES.length }),
    verifyHostPath: async () => true,
    openStream: async () => ({
      body: new ReadableStream({
        start(controller) {
          controller.enqueue(BYTES);
          controller.close();
        },
      }),
    }),
    ...overrides,
  };
}

/** Monta a requisição GET da rota com a consulta dada. */
function request(query) {
  return new Request(`http://host/api/present.download?${query}`);
}

test('responde 200 com bytes, tipo e nome do arquivo apresentado', async () => {
  const handler = createPresentDownloadHandler(fakeDeps());
  const response = await handler(request('sessionId=s1&seq=2&index=0'));
  assert.equal(response.status, 200);
  assert.equal(
    response.headers.get('content-type'),
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
  assert.ok(
    response.headers
      .get('content-disposition')
      .includes("filename*=UTF-8''relat%C3%B3rio.xlsx"),
  );
  assert.equal(response.headers.get('content-length'), String(BYTES.length));
  assert.equal(response.headers.get('cache-control'), 'no-store, no-transform');
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), BYTES);
});

test('responde 400 para coordenadas inválidas', async () => {
  const handler = createPresentDownloadHandler(fakeDeps());
  assert.equal((await handler(request('sessionId=s1&seq=1.5&index=0'))).status, 400);
  assert.equal((await handler(request('seq=2&index=0'))).status, 400);
  assert.equal((await handler(request('sessionId=s1&seq=2'))).status, 400);
});

test('responde 404 para evento que não apresentou arquivo', async () => {
  const handler = createPresentDownloadHandler(fakeDeps());
  assert.equal((await handler(request('sessionId=s1&seq=9&index=0'))).status, 404);
});

test('responde 404 para índice fora da lista do evento', async () => {
  const handler = createPresentDownloadHandler(fakeDeps());
  assert.equal((await handler(request('sessionId=s1&seq=2&index=5'))).status, 404);
});

test('responde 404 para sessão sem escopo de workspace', async () => {
  const deps = fakeDeps({
    readEvent: async () => ({
      target: {
        type: 'deliverables/presented',
        data: { turn: 1, callId: 'c1', files: [{ path: 'a.txt' }] },
      },
    }),
  });
  const handler = createPresentDownloadHandler(deps);
  assert.equal((await handler(request('sessionId=s2&seq=2&index=0'))).status, 404);
});

test('responde 404 quando o arquivo some do disco', async () => {
  const handler = createPresentDownloadHandler(
    fakeDeps({
      stat: async () => {
        throw Object.assign(new Error('sumiu'), { code: 'ENOENT' });
      },
    }),
  );
  assert.equal((await handler(request('sessionId=s1&seq=2&index=0'))).status, 404);
});

test('responde 500 para falha inesperada', async () => {
  const handler = createPresentDownloadHandler(
    fakeDeps({
      stat: async () => {
        throw new Error('boom');
      },
    }),
  );
  assert.equal((await handler(request('sessionId=s1&seq=2&index=0'))).status, 500);
});

test('responde 422 quando o caminho não confere com o filesystem verificado', async () => {
  const handler = createPresentDownloadHandler(
    fakeDeps({ verifyHostPath: async () => false }),
  );
  assert.equal((await handler(request('sessionId=s1&seq=2&index=0'))).status, 422);
});
