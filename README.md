# dsh-present-download

Botão **Baixar** nos cartões de arquivo que o agente apresenta no chat.

Hoje o cartão de um arquivo apresentado abre a prévia lateral e oferece abrir o
arquivo no computador do servidor. Em instalação sem área de trabalho (por
exemplo, o DSH dentro de container acessado pelo celular), essas ações não
servem para levar o arquivo até você. Este plugin adiciona uma terceira ação:
baixar o arquivo para o navegador ou o celular.

## Como funciona

- O host registra a rota autenticada `GET /api/present.download` com as
  coordenadas do evento de entrega (`sessionId`, `seq`, `index`), no mesmo
  molde da rota oficial de abertura. A rota confirma o evento, o escopo do
  workspace e o caminho pelo filesystem da sessão, e responde em streaming com
  `Content-Disposition: attachment` e o nome em `filename*` UTF-8.
- O cliente registra uma contribuição no slot `deliverables.file.actions` que
  desenha o botão **Baixar** no menu de ações do cartão. O clique é uma âncora
  comum de download: no navegador de computador baixa direto; no WebView do app
  Android, o `DownloadListener` salva em `Downloads/DSH` quando o módulo de
  downloads nativos está ligado.
- O botão aparece mesmo sem área de trabalho no servidor, porque a rota de
  download não depende dela.

## Limites

- Vale só para arquivos apresentados pela ferramenta `present`. O cartão de
  arquivos alterados no turno continua sem download nesta versão.
- A rota ignora `Range`: um download recomeçado baixa do zero.
- Não há teto de tamanho na rota (streaming nos dois lados). O teto de 100 MB
  continua valendo só para `blob:` e `data:` no app Android.

## Desenvolvimento

```bash
npm test
```

Os testes cobrem as coordenadas e cabeçalhos, a rota com dependências falsas
(400, 404, 422, 500 e 200 com corpo idêntico) e o cliente carregado em `vm`
(dicionários nos quatro idiomas e montagem da URL do botão).
