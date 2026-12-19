/**
 * Baixar no navegador ou no celular os arquivos apresentados no chat.
 *
 * O host registra uma rota autenticada de download (`/api/present.download`)
 * que entrega os bytes de um arquivo declarado pela ferramenta `present`. O
 * cliente (`client.js`) desenha o botão **Baixar** no cartão do arquivo.
 *
 * @module dsh-present-download
 */

import { DOWNLOAD_PATH } from './lib/coords.js';
import { createPresentDownloadHandler } from './lib/download-route.js';

/** Nome estável do plugin no cordis. */
export const name = 'present-download';

/** Serviços necessários para ler o evento, resolver o caminho e registrar a rota. */
export const inject = ['connection', 'sessionQuery', 'workspaceFiles', 'fs'];

/**
 * Registra a rota de download na cerca de autenticação do Connection.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 */
export function apply(ctx) {
  const logger = ctx.logger?.('present-download') ?? console;
  const handler = createPresentDownloadHandler({
    readEvent: (coords, signal) => ctx.sessionQuery.readEvent(coords, signal),
    scopeOf: (sessionId, signal) => ctx.workspaceFiles.scopeOf(sessionId, signal),
    stat: (scope, path, signal) => ctx.workspaceFiles.stat(scope, path, signal),
    fs: ctx.fs,
    logger,
  });

  const lifetime = new AbortController();
  const pending = new Set();
  ctx.effect(
    () => async () => {
      lifetime.abort();
      await Promise.allSettled(pending);
    },
    'present-download: rotas',
  );

  ctx.connection.fetch.register({
    path: DOWNLOAD_PATH,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: (request) => {
      const task = handler(
        new Request(request, {
          signal: AbortSignal.any([request.signal, lifetime.signal]),
        }),
      );
      pending.add(task);
      void task.then(
        () => pending.delete(task),
        () => pending.delete(task),
      );
      return task;
    },
  });
}
