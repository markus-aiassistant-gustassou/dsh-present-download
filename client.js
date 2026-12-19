/**
 * Botão Baixar no cartão de arquivo apresentado no chat.
 *
 * A contribuição entra no slot `deliverables.file.actions` ao lado da ação
 * oficial de abrir no computador do servidor. Diferente dela, não depende de
 * área de trabalho: o clique segue para a rota autenticada
 * `api/present.download`, que responde com o arquivo em anexo. No navegador de
 * computador o download é o do próprio navegador; no app Android, o
 * `DownloadListener` do WebView salva em `Downloads/DSH`.
 *
 * @module dsh-present-download/client
 */

window.__ModuleLoader__.load({
  id: 'dsh-present-download',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const NS = 'presentDownload';
    const en = { download: 'Download' };
    const pt = { download: 'Baixar' };
    const es = { download: 'Descargar' };
    const zh = { download: '下载' };

    /**
     * Troca a rota de abertura pelas coordenadas do cartão na rota de download.
     * Só a rota de arquivo apresentado (`api/present.open`) é aceita; a rota de
     * arquivos alterados fica fora, porque as coordenadas são de outro evento.
     * @param {unknown} actionUrl
     * @returns {string | null}
     */
    function downloadHref(actionUrl) {
      if (typeof actionUrl !== 'string') return null;
      const mark = actionUrl.indexOf('?');
      if (mark < 0) return null;
      const route = actionUrl.slice(0, mark);
      if (route !== 'api/present.open' && !route.endsWith('/api/present.open')) return null;
      const params = new URLSearchParams(actionUrl.slice(mark + 1));
      const sessionId = params.get('sessionId');
      const seq = params.get('seq');
      const index = params.get('index');
      if (!sessionId || !/^\d+$/.test(seq ?? '') || !/^\d+$/.test(index ?? '')) return null;
      const query = new URLSearchParams({ sessionId, seq, index });
      return `api/present.download?${query.toString()}`;
    }

    /**
     * Desenha o botão Baixar, ou nada quando a URL não é de arquivo apresentado.
     * @param {object} props dono do slot e rosto de locale injetado
     * @returns {object | null}
     */
    function BaixarButton(props) {
      const href = downloadHref(props?.actionUrl);
      if (!href) return null;
      const label = typeof props.t === 'function' ? props.t('download') : 'Baixar';
      return h(
        'a',
        {
          href,
          download: '',
          'data-present-download': 'true',
          style: {
            display: 'inline-flex',
            alignItems: 'center',
            padding: '4px 6px',
            whiteSpace: 'nowrap',
          },
        },
        label,
      );
    }

    /**
     * Registra os dicionários e a contribuição do botão Baixar.
     * @param {object} ctx raiz do cliente
     */
    function apply(ctx) {
      const t = ctx.locale.bind(NS);
      ctx.effect(
        () => ctx.locale.register(NS, { en, pt, es, zh }),
        'present-download: dicionários',
      );
      ctx.slots.inject('deliverables.file.actions', () =>
        ctx.slots.register(
          {
            name: 'deliverables.file.actions',
            id: 'present-download',
            order: 100,
            locale: NS,
            inject: () => ({ t }),
          },
          BaixarButton,
        ),
      );
    }

    return { inject: ['slots', 'locale'], apply };
  },
});
