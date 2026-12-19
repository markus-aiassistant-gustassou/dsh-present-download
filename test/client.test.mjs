import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLIENT = fs.readFileSync(path.join(ROOT, 'client.js'), 'utf8');

/** Extrai um literal `const nome = { ... };` do cliente e o avalia. */
function dictionary(name) {
  const marker = `const ${name} = {`;
  const start = CLIENT.indexOf(marker);
  assert.notEqual(start, -1, `dicionário ${name} não encontrado`);
  const open = start + marker.length - 1;
  const end = matchingBrace(CLIENT, open);
  return Function(`return ${CLIENT.slice(open, end + 1)}`)();
}

/** Encontra o fechamento da chave aberta na posição dada. */
function matchingBrace(source, open) {
  let depth = 0;
  for (let index = open; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1;
    else if (source[index] === '}') {
      depth -= 1;
      if (depth === 0) return index;
    }
  }
  throw new Error('literal não fecha');
}

/** Carrega o cliente com um registro falso e devolve o plugin capturado. */
function loadClient() {
  let captured;
  const sandbox = {
    window: {
      __ModuleLoader__: {
        load(spec) {
          captured = spec;
        },
      },
    },
    console,
    URL,
    URLSearchParams,
  };
  vm.runInNewContext(CLIENT, sandbox, { filename: 'client.js' });
  assert.ok(captured, 'cliente não se registrou');
  const react = {
    createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
  };
  /** Devolve o React falso e recusa qualquer outro require. */
  const requireStub = (id) => {
    if (id === 'react') return react;
    throw new Error(`require inesperado: ${id}`);
  };
  return captured.factory(requireStub);
}

/** Aplica o plugin num ctx falso e captura os dicionários e o slot registrados. */
function applyClient() {
  const plugin = loadClient();
  const captured = { dicts: null, registrations: {} };
  const ctx = {
    effect: (fn) => fn(),
    locale: {
      register: (ns, dicts) => {
        captured.ns = ns;
        captured.dicts = dicts;
      },
      bind: () => (key) => captured.dicts?.en?.[key] ?? key,
    },
    slots: {
      inject: (name, fn) => {
        captured.registrations[name] = fn();
      },
      register: (options, component) => ({ options, component }),
    },
  };
  plugin.apply(ctx);
  return { plugin, captured };
}

test('os quatro dicionários do cliente têm as mesmas chaves preenchidas', () => {
  const dicts = { en: dictionary('en'), pt: dictionary('pt'), es: dictionary('es'), zh: dictionary('zh') };
  const keys = Object.keys(dicts.en).sort();
  assert.ok(keys.length >= 1, 'dicionário en vazio');
  for (const [id, dict] of Object.entries(dicts)) {
    assert.deepEqual(Object.keys(dict).sort(), keys, `chaves divergentes em ${id}`);
    for (const key of keys) assert.ok(String(dict[key]).trim() !== '', `${id}:${key} vazio`);
  }
});

test('o cliente não usa cor fixa em hex', () => {
  assert.deepEqual(CLIENT.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [], []);
});

test('registra os dicionários e a contribuição no slot de ações do cartão', () => {
  const { plugin, captured } = applyClient();
  assert.ok(plugin.inject.includes('slots'));
  assert.ok(plugin.inject.includes('locale'));
  assert.ok(captured.dicts, 'dicionários não registrados');
  const registration = captured.registrations['deliverables.file.actions'];
  assert.ok(registration, 'slot deliverables.file.actions não registrado');
  assert.equal(registration.options.name, 'deliverables.file.actions');
  assert.equal(registration.options.id, 'present-download');
});

test('o botão Baixar monta a URL da rota de download a partir da actionUrl', () => {
  const { captured } = applyClient();
  const { options, component } = captured.registrations['deliverables.file.actions'];
  const face = typeof options.inject === 'function' ? options.inject() : {};
  const element = component({
    ...face,
    actionUrl: 'api/present.open?sessionId=s1&seq=2&index=0',
    available: false,
    pending: false,
    t: (key) => ({ download: 'Baixar' })[key] ?? key,
  });
  assert.equal(element.type, 'a');
  assert.equal(element.props.href, 'api/present.download?sessionId=s1&seq=2&index=0');
  assert.equal(element.props.download, '');
  assert.ok(element.children.includes('Baixar'));
});

test('a contribuição ignora a rota de arquivos alterados', () => {
  const { captured } = applyClient();
  const { component } = captured.registrations['deliverables.file.actions'];
  const element = component({
    actionUrl: 'api/changes.open?sessionId=s1&seq=2&index=0',
    available: true,
    pending: false,
    t: (key) => key,
  });
  assert.equal(element, null);
});
