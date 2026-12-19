/**
 * Rota autenticada que entrega os bytes de um arquivo apresentado no chat.
 *
 * O desenho espelha `handlePresentOpen` do plugin oficial de entregáveis (ler o
 * evento pelas coordenadas, confirmar o caminho pelo filesystem da sessão), com
 * duas diferenças: não exige área de trabalho disponível e responde com o
 * arquivo em anexo, em vez de abrir no computador do servidor.
 *
 * @module dsh-present-download/download-route
 */

import { createReadStream } from 'node:fs';
import { Readable } from 'node:stream';

import {
  basenameOf,
  contentDisposition,
  failureStatus,
  isPresentedData,
  isPresentedFile,
  mimeForName,
  parseCoordinates,
} from './coords.js';

/**
 * Abre o arquivo verificado como fluxo de leitura web.
 * @param {string} path caminho absoluto já conferido
 * @param {AbortSignal | undefined} signal
 * @returns {{ body: ReadableStream }}
 */
function defaultOpenStream(path, signal) {
  return { body: Readable.toWeb(createReadStream(path, signal ? { signal } : undefined)) };
}

/**
 * Confere que o caminho absoluto é o mesmo que o filesystem da sessão resolve.
 * @param {object} fs serviço `fs` do harness
 * @param {string} path
 * @param {AbortSignal | undefined} signal
 * @returns {Promise<boolean>}
 */
async function defaultVerifyHostPath(fs, path, signal) {
  const mapped = fs.processPathFromHostPath(path);
  if (mapped === undefined) return false;
  const resolved = await fs.resolve(mapped, { signal });
  return fs.processPath(resolved) === path;
}

/**
 * Cria o manipulador da rota `GET /api/present.download`.
 * @param {object} deps funções do harness e costuras de teste
 * @param {(coords: { sessionId: string, seq: number }, signal: AbortSignal | undefined) => Promise<{ target: object }>} deps.readEvent
 * @param {(sessionId: string, signal: AbortSignal | undefined) => Promise<object | undefined>} deps.scopeOf
 * @param {(scope: object, path: string, signal: AbortSignal | undefined) => Promise<{ absolutePath: string, bytes?: number }>} deps.stat
 * @param {object} [deps.fs] serviço `fs`, usado na conferência do caminho
 * @param {(path: string, signal: AbortSignal | undefined) => Promise<boolean>} [deps.verifyHostPath]
 * @param {(path: string, signal: AbortSignal | undefined) => Promise<{ body: ReadableStream }>} [deps.openStream]
 * @param {{ warn?: Function }} [deps.logger]
 * @returns {(request: Request) => Promise<Response>}
 */
export function createPresentDownloadHandler(deps) {
  const { fs, logger } = deps;
  const sessionQuery = { readEvent: deps.readEvent };
  const workspaceFiles = { scopeOf: deps.scopeOf, stat: deps.stat };
  const verifyHostPath =
    deps.verifyHostPath ?? ((path, signal) => defaultVerifyHostPath(fs, path, signal));
  const openStream = deps.openStream ?? defaultOpenStream;

  /**
   * Atende um pedido de download pelas coordenadas da consulta.
   * @param {Request} request
   * @returns {Promise<Response>}
   */
  return async function handlePresentDownload(request) {
    const signal = request.signal;
    const url = new URL(request.url);
    const coords = parseCoordinates(url.searchParams);
    if (!coords) {
      return new Response('Invalid presented file coordinates.', { status: 400 });
    }
    try {
      signal?.throwIfAborted();
      const read = await sessionQuery.readEvent(
        { sessionId: coords.sessionId, seq: coords.seq, before: 0, after: 0 },
        signal,
      );
      const target = read?.target;
      const file =
        target?.type === 'deliverables/presented' && isPresentedData(target.data)
          ? target.data.files[coords.index]
          : undefined;
      if (!isPresentedFile(file)) {
        return new Response('Presented file not found in this Session result.', { status: 404 });
      }
      const scope = await workspaceFiles.scopeOf(coords.sessionId, signal);
      if (scope === undefined) {
        return new Response('Presented file Session not found.', { status: 404 });
      }
      const stat = await workspaceFiles.stat(scope, file.path, signal);
      const path = stat.absolutePath;
      if (!(await verifyHostPath(path, signal))) {
        return new Response('Path has no verified Host path.', { status: 422 });
      }
      signal?.throwIfAborted();
      const name = basenameOf(file.path) || basenameOf(path) || 'download';
      const { body } = await openStream(path, signal);
      const headers = {
        'content-type': mimeForName(name),
        'content-disposition': contentDisposition(name),
        'cache-control': 'no-store, no-transform',
        'x-content-type-options': 'nosniff',
      };
      if (Number.isFinite(stat.bytes)) headers['content-length'] = String(stat.bytes);
      return new Response(body, { headers });
    } catch (error) {
      if (signal?.aborted) throw error;
      logger?.warn?.('present-download: falha ao servir arquivo apresentado', {
        code: error?.code ?? error?.message,
      });
      return new Response('Presented file unavailable.', { status: failureStatus(error) });
    }
  };
}
