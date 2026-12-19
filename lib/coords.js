/**
 * Coordenadas, validação e cabeçalhos da rota de download de arquivo apresentado.
 *
 * Um arquivo apresentado é endereçado só pelas coordenadas do evento declarável
 * na sessão (`sessionId`, `seq`, `index`), nunca por um caminho que o navegador
 * invente. Este módulo concentra as regras puras desse contrato.
 *
 * @module dsh-present-download/coords
 */

/** Caminho autenticado da rota de download, como o Connection registra. */
export const DOWNLOAD_PATH = '/api/present.download';

/** Forma relativa da rota, resolvida contra a base do documento. */
export const DOWNLOAD_ROUTE = 'api/present.download';

const NUMERIC = /^\d+$/;

/**
 * Lê as coordenadas de uma consulta.
 * @param {string | URLSearchParams} input consulta crua ou já analisada
 * @returns {{ sessionId: string, seq: number, index: number } | null}
 */
export function parseCoordinates(input) {
  const params =
    typeof input === 'string'
      ? new URLSearchParams(input.startsWith('?') ? input.slice(1) : input)
      : input;
  const sessionId = params.get('sessionId');
  const seq = params.get('seq');
  const index = params.get('index');
  if (!sessionId || seq === null || index === null) return null;
  if (!NUMERIC.test(seq) || !NUMERIC.test(index)) return null;
  const seqNumber = Number(seq);
  const indexNumber = Number(index);
  if (!Number.isSafeInteger(seqNumber) || !Number.isSafeInteger(indexNumber)) return null;
  return { sessionId, seq: seqNumber, index: indexNumber };
}

/**
 * Monta a consulta da rota de download a partir das coordenadas.
 * @param {{ sessionId: string, seq: number, index: number }} coords
 * @returns {string}
 */
export function buildDownloadQuery(coords) {
  return new URLSearchParams({
    sessionId: coords.sessionId,
    seq: String(coords.seq),
    index: String(coords.index),
  }).toString();
}

/**
 * Último segmento de um caminho com barra ou contrabarra.
 * @param {string} path
 * @returns {string}
 */
export function basenameOf(path) {
  const at = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'));
  return at === -1 ? path : path.slice(at + 1);
}

/** Tipos por extensão para o cabeçalho de resposta. */
const MIME_BY_EXTENSION = {
  pdf: 'application/pdf',
  txt: 'text/plain',
  html: 'text/html',
  htm: 'text/html',
  csv: 'text/csv',
  json: 'application/json',
  md: 'text/markdown',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  mp3: 'audio/mpeg',
  mp4: 'video/mp4',
  wav: 'audio/wav',
  zip: 'application/zip',
  gz: 'application/gzip',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  odt: 'application/vnd.oasis.opendocument.text',
  ods: 'application/vnd.oasis.opendocument.spreadsheet',
  odp: 'application/vnd.oasis.opendocument.presentation',
};

/**
 * Tipo de conteúdo pela extensão do nome, sem diferenciar caixa.
 * @param {string} name
 * @returns {string}
 */
export function mimeForName(name) {
  const dot = name.lastIndexOf('.');
  if (dot <= 0 || dot === name.length - 1) return 'application/octet-stream';
  return MIME_BY_EXTENSION[name.slice(dot + 1).toLowerCase()] ?? 'application/octet-stream';
}

/**
 * Cabeçalho de download com nome ASCII de reserva e nome UTF-8 completo.
 * @param {string} name
 * @returns {string}
 */
export function contentDisposition(name) {
  const ascii = name.replace(/[^ -~]/g, '_').replace(/["\\]/g, '_') || 'download';
  const encoded = encodeURIComponent(name).replace(
    /[*'()]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

/**
 * Valida um arquivo declarado num evento de entrega.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isPresentedFile(value) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const { path, description } = value;
  return (
    typeof path === 'string' &&
    path.trim().length > 0 &&
    (description === undefined || typeof description === 'string')
  );
}

/**
 * Valida os dados de um evento `deliverables/presented`.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isPresentedData(value) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const { turn, callId, files } = value;
  return (
    typeof turn === 'number' &&
    Number.isSafeInteger(turn) &&
    turn >= 1 &&
    typeof callId === 'string' &&
    callId.length > 0 &&
    Array.isArray(files)
  );
}

const NOT_FOUND_CODES = new Set([
  'session/not-found',
  'workspace-file/not-found',
  'workspace-file/not-regular-file',
  'SESSION_QUERY_SESSION_NOT_FOUND',
  'SESSION_QUERY_EVENT_NOT_FOUND',
  'ENOENT',
  'ENOTDIR',
]);

/**
 * Traduz uma falha de leitura para 404 (sumiu) ou 500 (inesperado).
 * @param {unknown} error
 * @returns {number}
 */
export function failureStatus(error) {
  const codes = [error?.code, error?.remote?.code];
  return codes.some((code) => NOT_FOUND_CODES.has(code)) ? 404 : 500;
}
