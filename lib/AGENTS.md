# lib

<!-- agents-index:begin -->
## Index

### `coords.js`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `parseCoordinates` | 24-38 | `input` | Lê as coordenadas de uma consulta. |
| `buildDownloadQuery` | 45-51 | `coords` | Monta a consulta da rota de download a partir das coordenadas. |
| `basenameOf` | 58-61 | `path` | Último segmento de um caminho com barra ou contrabarra. |
| `mimeForName` | 99-103 | `name` | Tipo de conteúdo pela extensão do nome, sem diferenciar caixa. |
| `contentDisposition` | 110-117 | `name` | Cabeçalho de download com nome ASCII de reserva e nome UTF-8 completo. |
| `isPresentedFile` | 124-132 | `value` | Valida um arquivo declarado num evento de entrega. |
| `isPresentedData` | 139-150 | `value` | Valida os dados de um evento `deliverables/presented`. |
| `failureStatus` | 167-170 | `error` | Traduz uma falha de leitura para 404 (sumiu) ou 500 (inesperado). |

### `download-route.js`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `defaultOpenStream` | 31-33 | `path, signal` | Abre o arquivo verificado como fluxo de leitura web. |
| `defaultVerifyHostPath` | 42-47 | `fs, path, signal` | Confere que o caminho absoluto é o mesmo que o filesystem da sessão resolve. |
| `createPresentDownloadHandler` | 61-123 | `deps` | Cria o manipulador da rota `GET /api/present.download`. |
| `createPresentDownloadHandler.handlePresentDownload` | 74-122 | `request` | Atende um pedido de download pelas coordenadas da consulta. |
<!-- agents-index:end -->
