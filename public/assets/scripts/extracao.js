// public/assets/scripts/extracao.js
// Extrator consolidado: ordem exata dos cards, caminhos atualizados
// (faltas/zbd_faltas.txt e lotacoes_descricao com 15 arquivos) e persistência
// local de matrícula e senha no navegador.

const ORGAO_FIXO = '652';
const STORAGE_MATRICULA = `sigrh_matricula_${ORGAO_FIXO}`;
const STORAGE_SENHA = `sigrh_senha_${ORGAO_FIXO}`;

const ARQUIVOS_LOTACOES_DESC = [
  ...Array.from({ length: 14 }, (_, i) => `zbd_lotacao_descricao_${String(i + 1).padStart(3, '0')}.txt`),
  'zbd_lotacao_descricao_099.txt'
];

const RELATORIOS_CONFIG = [
  { id: 'robo1', nome: 'Cadastro', pasta: 'cadastro', arquivo: 'zbd_cadastro.txt', executavel: true },
  { id: 'robo2', nome: 'Inc. Averbações', pasta: 'inclui_averbacoes', arquivo: 'zbd_inclui_averbacoes.txt', executavel: true },
  { id: 'robo3', nome: 'Exc. Averbações', pasta: 'exclui_averbacoes', arquivo: 'zbd_exclui_averbacoes.txt', executavel: true },
  { id: 'robo4', nome: 'Afastamentos', pasta: 'afastamentos', arquivo: 'zbd_afastamentos.txt', executavel: true },
  { id: 'robo5', nome: 'Rev. Aposentadoria', pasta: 'reversao_aposentadoria', arquivo: 'zbd_reversao_aposentadoria.txt', executavel: true },
  { id: 'robo6', nome: 'Lotações', pasta: 'lotacoes', arquivo: 'zbd_lotacoes.txt', executavel: true },
  { id: 'faltas', nome: 'Faltas', pasta: 'faltas', arquivo: 'zbd_faltas.txt', executavel: false },
  { id: 'lotac_desc', nome: 'Lotações Desc.', pasta: 'lotacoes_descricao', arquivosLote: ARQUIVOS_LOTACOES_DESC, executavel: true, abrirModal: true }
];

const estadoUI = {
  arquivosLocais: {},
  syncManifesto: null
};

function salvarCredenciaisLocais() {
  try {
    const matricula = document.getElementById('matricula')?.value.trim() || '';
    const senha = document.getElementById('senha')?.value || '';
    if (matricula) localStorage.setItem(STORAGE_MATRICULA, matricula);
    else localStorage.removeItem(STORAGE_MATRICULA);

    if (senha) localStorage.setItem(STORAGE_SENHA, senha);
    else localStorage.removeItem(STORAGE_SENHA);
  } catch { }
}

function carregarCredenciaisLocais() {
  try {
    const inputMatricula = document.getElementById('matricula');
    const inputSenha = document.getElementById('senha');
    const matriculaSalva = localStorage.getItem(STORAGE_MATRICULA) || '';
    const senhaSalva = localStorage.getItem(STORAGE_SENHA) || '';
    if (inputMatricula && matriculaSalva) inputMatricula.value = matriculaSalva;
    if (inputSenha && senhaSalva) inputSenha.value = senhaSalva;
  } catch { }
}

function logExtracao(msg, cor = '') {
  const area = document.getElementById('logArea');
  if (!area) return;
  const hora = new Date().toLocaleTimeString('pt-BR');
  const linha = document.createElement('div');
  linha.className = 'log-entry';
  linha.innerHTML = `<span class="time">${hora}</span><span class="msg ${cor}">${msg}</span>`;
  area.appendChild(linha);
  area.scrollTop = area.scrollHeight;
}

function setProgressoGeral(pct, texto) {
  const limpo = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  const bar = document.getElementById('barraGeral');
  const label = document.getElementById('labelGeral');
  if (bar) bar.style.width = `${limpo}%`;
  if (label) label.textContent = texto || `${limpo}%`;
}

function obterEstadoSync(rel) {
  const item = estadoUI.syncManifesto?.itens?.[rel.id];
  if (!item) {
    return { classePonto: '', texto: 'Drive: não verificado', data: '—' };
  }
  const acao = item.acao || (item.existeNoDrive ? 'atualizado' : 'enviar');
  const classePonto = acao === 'enviar' ? 'pendente' : acao === 'baixar' ? 'baixar' : 'ok';
  const rotulo = item.existeNoDrive ? `Drive · ${acao}` : 'Não está no Drive';
  return { classePonto, texto: rotulo, data: item.atualizadoEm || '—' };
}

function renderizarCardsRelatorios() {
  const grid = document.getElementById('gridRelatorios');
  if (!grid) return;

  grid.innerHTML = '';
  let presentes = 0;

  RELATORIOS_CONFIG.forEach((rel) => {
    const local = estadoUI.arquivosLocais[rel.id] || { existe: false, atualizadoEm: '—', encontrados: 0, total: 1 };
    if (local.existe) presentes += 1;

    const sync = obterEstadoSync(rel);
    const urlPasta = `/relatorios/${rel.pasta}/`;
    const urlArquivo = `${urlPasta}${rel.arquivo || ''}`;

    const rotuloArquivo = Array.isArray(rel.arquivosLote)
      ? `${local.encontrados || 0}/${rel.arquivosLote.length} arquivos`
      : rel.arquivo;

    const linkArquivo = local.existe
      ? `<a href="${Array.isArray(rel.arquivosLote) ? urlPasta : urlArquivo}" target="_blank" rel="noopener">${rotuloArquivo}</a>`
      : `<span class="sem-arquivo">${rotuloArquivo}</span>`;

    const card = document.createElement('div');
    card.className = 'robo-card';
    card.dataset.relId = rel.id;

    card.innerHTML = `
      <div class="robo-card-header">
        <span class="robo-nome" title="${rel.nome}">${rel.nome}</span>
        <span class="robo-ponto ${sync.classePonto}" title="${sync.texto}"></span>
      </div>
      <div class="robo-progress">
        <div class="robo-progress-bar" style="width: ${local.existe ? '100%' : '0%'}"></div>
      </div>
      <div class="robo-meta-linha">
        Local: ${local.existe ? local.atualizadoEm : 'não encontrado'}<br>
        ${sync.texto} · ${sync.data}
      </div>
      <div class="robo-arquivo">${linkArquivo}</div>
      ${rel.abrirModal
        ? `<button type="button" class="robo-btn-exec" onclick="abrirModalUas()">Gerenciar UAs</button>`
        : rel.executavel
          ? `<button type="button" class="robo-btn-exec" onclick="executarRelatorio('${rel.id}')">Extrair</button>`
          : `<button type="button" class="robo-btn-exec" disabled>Consulta local</button>`}
    `;

    grid.appendChild(card);
  });

  const resumo = document.getElementById('resumoPastas');
  if (resumo) {
    resumo.textContent = `${presentes}/${RELATORIOS_CONFIG.length} itens locais encontrados`;
  }
}

async function verificarArquivosLocais() {
  await Promise.all(RELATORIOS_CONFIG.map(async (rel) => {
    if (Array.isArray(rel.arquivosLote)) {
      let encontrados = 0;
      let maisRecente = 0;
      await Promise.all(rel.arquivosLote.map(async (nomeArq) => {
        try {
          const resp = await fetch(`/relatorios/${rel.pasta}/${nomeArq}`, { method: 'HEAD' });
          if (resp.ok) {
            encontrados += 1;
            const lm = resp.headers.get('last-modified');
            if (lm) maisRecente = Math.max(maisRecente, new Date(lm).getTime());
          }
        } catch { }
      }));
      estadoUI.arquivosLocais[rel.id] = {
        existe: encontrados > 0,
        encontrados,
        total: rel.arquivosLote.length,
        atualizadoEm: maisRecente ? new Date(maisRecente).toLocaleString('pt-BR') : (encontrados > 0 ? 'Disponível' : '—')
      };
      return;
    }

    const url = `/relatorios/${rel.pasta}/${rel.arquivo}`;
    try {
      const resp = await fetch(url, { method: 'HEAD' });
      const lastMod = resp.headers.get('last-modified');
      estadoUI.arquivosLocais[rel.id] = {
        existe: resp.ok,
        encontrados: resp.ok ? 1 : 0,
        total: 1,
        atualizadoEm: lastMod ? new Date(lastMod).toLocaleString('pt-BR') : (resp.ok ? 'Disponível' : '—')
      };
    } catch {
      estadoUI.arquivosLocais[rel.id] = { existe: false, encontrados: 0, total: 1, atualizadoEm: '—' };
    }
  }));
}

async function consultarStatusSync() {
  try {
    const resp = await fetch('/api/sync/status');
    if (!resp.ok) throw new Error('Indisponível');
    const data = await resp.json();
    estadoUI.syncManifesto = data;
    document.getElementById('syncVersao').textContent = `v${data.versao ?? 0}`;
    document.getElementById('syncAtualizadoEm').textContent = data.atualizadoEm || '—';
    document.getElementById('syncEstadoGeral').textContent = data.estadoGeral || 'Sincronizado';
  } catch {
    estadoUI.syncManifesto = null;
    document.getElementById('syncVersao').textContent = 'v0 (local)';
    document.getElementById('syncAtualizadoEm').textContent = '—';
    document.getElementById('syncEstadoGeral').textContent = 'Não sincronizado';
  }
}

async function atualizarLocais() {
  setProgressoGeral(30, 'Consultando relatórios locais...');
  await verificarArquivosLocais();
  await consultarStatusSync();
  renderizarCardsRelatorios();
  setProgressoGeral(100, '100%');
  logExtracao('Estado local dos relatórios atualizado.');
}

async function consumirSSE(url, payload) {
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!resp.ok || !resp.body) {
    const err = await resp.json().catch(() => ({}));
    throw new Error(err.erro || `Erro HTTP ${resp.status}`);
  }
  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const ultimaMsgPorRobo = {};

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const partes = buffer.split('\n\n');
    buffer = partes.pop() || '';
    for (const bloco of partes) {
      const linha = bloco.split('\n').find(l => l.startsWith('data: '));
      if (!linha) continue;
      const evt = JSON.parse(linha.slice(6));

      if (evt.tipo === 'progresso') {
        setProgressoGeral(evt.progresso);

        const card = document.querySelector(`.robo-card[data-rel-id="${evt.robo}"]`);
        const bar = card?.querySelector('.robo-progress-bar');
        if (bar) bar.style.width = `${evt.progresso || 0}%`;

        // Atualiza status individual de UA (robo7)
        if (evt.robo === 'robo7' && evt.ua) {
          const ponto = document.querySelector(`[data-ua-ponto="${evt.ua}"]`);
          const texto = document.querySelector(`[data-ua-texto="${evt.ua}"]`);
          if (evt.status === 'concluido') {
            if (ponto) ponto.className = 'robo-ponto ok';
            if (texto) texto.textContent = 'Concluído';
          } else if (evt.status === 'erro') {
            if (ponto) ponto.className = 'robo-ponto pendente';
            if (texto) texto.textContent = 'Erro';
          } else if (evt.status === 'processando') {
            if (ponto) ponto.className = 'robo-ponto baixar';
            if (texto) texto.textContent = `Processando (${evt.progresso || 0}%)`;
          }
        }

        const status = evt.status || '';
        if (status === 'iniciando' || status === 'pendente') continue;

        const msg = (evt.mensagem || '').trim();
        if (!msg) continue;

        const dedupKey = evt.ua ? `${evt.robo}:${evt.ua}` : evt.robo;
        if (ultimaMsgPorRobo[dedupKey] === msg) continue;
        ultimaMsgPorRobo[dedupKey] = msg;

        const rel = RELATORIOS_CONFIG.find(r => r.id === evt.robo);
        const nomeRobo = rel ? rel.nome : evt.robo;
        const prefixo = evt.ua ? `${nomeRobo} [${evt.ua}]` : nomeRobo;

        let cor = '';
        if (status === 'erro') cor = 'vermelho';
        else if (status === 'concluido') cor = 'verde';

        logExtracao(`${prefixo}: ${msg}`, cor);
      } else if (evt.tipo === 'final') {
        logExtracao(evt.mensagem || 'Extração concluída.', 'verde');
      } else if (evt.tipo === 'erro') {
        logExtracao(evt.mensagem || 'Erro na extração.', 'vermelho');
      }
    }
  }
}

function obterCredenciais() {
  const matricula = document.getElementById('matricula')?.value.trim() || '';
  const senha = document.getElementById('senha')?.value || '';
  if (!matricula || !senha) {
    logExtracao('Informe matrícula do operador e senha SIGRH.', 'amarelo');
    return null;
  }
  salvarCredenciaisLocais();
  return { orgao: ORGAO_FIXO, matricula, senha };
}

async function executarTodos() {
  const logArea = document.getElementById('logArea');
  if (logArea) logArea.innerHTML = '';
  const cred = obterCredenciais();
  if (!cred) return;

  const robos = [...document.querySelectorAll('input[data-robo-ativo]:checked')]
    .map(c => c.dataset.roboAtivo);
  if (robos.length === 0) {
    logExtracao('Nenhum robô marcado em Configurações → Robôs. Nada a executar.', 'amarelo');
    return;
  }

  document.getElementById('btnExecutar').disabled = true;
  document.getElementById('btnCancelar').disabled = false;
  try {
    await consumirSSE('/executar', { ...cred, robos });
    await atualizarLocais();
  } catch (err) {
    logExtracao(`Erro na extração: ${err.message}`, 'vermelho');
  } finally {
    document.getElementById('btnExecutar').disabled = false;
    document.getElementById('btnCancelar').disabled = true;
  }
}

async function executarRelatorio(robo) {
  const logArea = document.getElementById('logArea');
  if (logArea) logArea.innerHTML = '';
  const cred = obterCredenciais();
  if (!cred) return;
  document.getElementById('btnExecutar').disabled = true;
  document.getElementById('btnCancelar').disabled = false;
  try {
    await consumirSSE('/executar-robo', { ...cred, robo });
    await atualizarLocais();
  } catch (err) {
    logExtracao(`Erro em ${robo}: ${err.message}`, 'vermelho');
  } finally {
    document.getElementById('btnExecutar').disabled = false;
    document.getElementById('btnCancelar').disabled = true;
  }
}

// ====== MODAL DE UAs (robo7 — lotacoes_descricao) ======
const UAS_LISTA = ['001', '002', '003', '004', '005', '006', '007', '008', '009', '010', '011', '012', '013', '014', '099'];

function renderizarListaUas() {
  const container = document.getElementById('listaUas');
  if (!container || container.dataset.renderizada) return;
  container.dataset.renderizada = 'true';
  container.innerHTML = UAS_LISTA.map(ua => `
    <div style="display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-bottom: 1px solid #e2e8f0;">
      <span style="font-weight: 700; min-width: 36px;">${ua}</span>
      <span class="robo-ponto" data-ua-ponto="${ua}"></span>
      <span style="flex: 1; font-size: 0.85rem; color: #64748b;" data-ua-texto="${ua}">—</span>
      <button type="button" class="robo-btn-exec" onclick="executarRelatorioUa('${ua}')">Extrair</button>
    </div>
  `).join('');
}

function abrirModalUas() {
  renderizarListaUas();
  const overlay = document.getElementById('modalUas');
  if (overlay) overlay.classList.add('active');
  atualizarStatusUasLocal();
}

function fecharModalUas() {
  const overlay = document.getElementById('modalUas');
  if (overlay) overlay.classList.remove('active');
}

async function atualizarStatusUasLocal() {
  await Promise.all(UAS_LISTA.map(async (ua) => {
    const nome = `zbd_lotacao_descricao_${ua}.txt`;
    const ponto = document.querySelector(`[data-ua-ponto="${ua}"]`);
    const texto = document.querySelector(`[data-ua-texto="${ua}"]`);
    try {
      const resp = await fetch(`/relatorios/lotacoes_descricao/${nome}`, { method: 'HEAD' });
      if (resp.ok) {
        if (ponto) ponto.className = 'robo-ponto ok';
        if (texto) texto.textContent = 'Disponível';
      } else {
        if (ponto) ponto.className = 'robo-ponto';
        if (texto) texto.textContent = 'Pendente';
      }
    } catch {
      if (ponto) ponto.className = 'robo-ponto';
      if (texto) texto.textContent = 'Pendente';
    }
  }));
}

async function executarTodosUas() {
  const logArea = document.getElementById('logArea');
  if (logArea) logArea.innerHTML = '';
  const cred = obterCredenciais();
  if (!cred) return;
  document.getElementById('btnExecutar').disabled = true;
  document.getElementById('btnCancelar').disabled = false;
  try {
    await consumirSSE('/executar-robo', { ...cred, robo: 'robo7' });
    await atualizarStatusUasLocal();
    await atualizarLocais();
  } catch (err) {
    logExtracao(`Erro no robo7: ${err.message}`, 'vermelho');
  } finally {
    document.getElementById('btnExecutar').disabled = false;
    document.getElementById('btnCancelar').disabled = true;
  }
}

async function executarRelatorioUa(ua) {
  const logArea = document.getElementById('logArea');
  if (logArea) logArea.innerHTML = '';
  const cred = obterCredenciais();
  if (!cred) return;
  document.getElementById('btnExecutar').disabled = true;
  document.getElementById('btnCancelar').disabled = false;
  try {
    await consumirSSE('/executar-robo', { ...cred, robo: 'robo7', ua });
    await atualizarStatusUasLocal();
    await atualizarLocais();
  } catch (err) {
    logExtracao(`Erro no robo7 (UA ${ua}): ${err.message}`, 'vermelho');
  } finally {
    document.getElementById('btnExecutar').disabled = false;
    document.getElementById('btnCancelar').disabled = true;
  }
}

async function carregarConfigBrowser() {
  try {
    const r = await fetch('/config');
    if (!r.ok) return;
    const cfg = await r.json();
    const cb = document.getElementById('cfgShowBrowser');
    if (cb) cb.checked = !!cfg.showBrowser;

    // Aplica robos: null/undefined = todos marcados; array = só os listados
    const ativos = Array.isArray(cfg.robos) ? cfg.robos : null;
    document.querySelectorAll('input[data-robo-ativo]').forEach(ch => {
      ch.checked = ativos ? ativos.includes(ch.dataset.roboAtivo) : true;
    });
    const cbRetry = document.getElementById('cfgRetryInfinito');
    if (cbRetry) cbRetry.checked = !!cfg.retryInfinito;
  } catch { }
}

document.addEventListener('DOMContentLoaded', async () => {
  const inputOrgao = document.getElementById('orgao');
  if (inputOrgao) {
    inputOrgao.value = ORGAO_FIXO;
    inputOrgao.readOnly = true;
    inputOrgao.disabled = true;
  }

  carregarCredenciaisLocais();

  document.getElementById('matricula')?.addEventListener('input', salvarCredenciaisLocais);
  document.getElementById('senha')?.addEventListener('input', salvarCredenciaisLocais);

  document.getElementById('btnToggleSenha')?.addEventListener('click', () => {
    const inp = document.getElementById('senha');
    if (inp) inp.type = inp.type === 'password' ? 'text' : 'password';
  });

  document.getElementById('btnExecutar')?.addEventListener('click', executarTodos);
  document.getElementById('btnCancelar')?.addEventListener('click', async () => {
    await fetch('/cancelar', { method: 'POST' }).catch(() => { });
    logExtracao('Cancelamento solicitado.', 'amarelo');
  });

  document.getElementById('cfgShowBrowser')?.addEventListener('change', async (e) => {
    await fetch('/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ showBrowser: !!e.target.checked })
    }).catch(() => { });
  });

    document.getElementById('cfgRetryInfinito')?.addEventListener('change', async (e) => {
    await fetch('/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ retryInfinito: !!e.target.checked })
    }).catch(() => {});
  });

  renderizarCardsRelatorios();
  await carregarConfigBrowser();

  // Handlers dos checkboxes de robô (persistência server-side)
  document.querySelectorAll('input[data-robo-ativo]').forEach(ch => {
    ch.addEventListener('change', async () => {
      const novos = [...document.querySelectorAll('input[data-robo-ativo]:checked')]
        .map(c => c.dataset.roboAtivo);
      await fetch('/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ robos: novos })
      }).catch(() => { });
    });
  });

  await atualizarLocais();
});