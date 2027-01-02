// robos/robo7-lotacao-descricao.js
const fs = require('fs');
const path = require('path');
const { checkCancel, log, clicarNoFrame, abrirBrowser, detectarLoginNoContexto } = require('../utils/helpers');
const { loginSIGRH } = require('../utils/login');

const UAS_LISTA = ['001', '002', '003', '004', '005', '006', '007', '008', '009', '010', '011', '012', '013', '014', '099'];

async function executarRobo7(orgao, matricula, senha, onProgress, PASTA_RELATORIOS, SUBPASTAS, uaEspecifica) {
  const pastaSaida = SUBPASTAS.lotacoes_descricao;
  if (!fs.existsSync(pastaSaida)) fs.mkdirSync(pastaSaida, { recursive: true });

  // ===== LOG DE DEBUG (arquivo) =====
  const debugLogPath = path.join(pastaSaida, '_debug-robo7.log');
  const logDiag = (msg) => {
    try { fs.appendFileSync(debugLogPath, `[${new Date().toISOString()}] ${msg}\n`, 'utf8'); } catch (_) { }
  };
  try {
    if (uaEspecifica) {
      // Retry de UA específica: anexa (preserva log da execução completa anterior)
      fs.appendFileSync(debugLogPath, `\n=== Retry UA ${uaEspecifica} em ${new Date().toISOString()} ===\n`, 'utf8');
    } else {
      fs.writeFileSync(debugLogPath, `=== Execução iniciada em ${new Date().toISOString()} ===\n`, 'utf8');
    }
  } catch (_) { }
  logDiag(`Iniciando robo7. uaEspecifica=${uaEspecifica || '(todas)'}`);
  // ==================================

  const listaUas = uaEspecifica ? [String(uaEspecifica).padStart(3, '0')] : UAS_LISTA;
  const total = listaUas.length;
  const ok = [];
  const falhas = [];

  for (let i = 0; i < total; i++) {
    const ua = listaUas[i];
    const pctBase = Math.floor((i / total) * 100);
    const pctRange = Math.floor(100 / total);

    checkCancel();

    try {
      await executarUmaUa(orgao, matricula, senha, ua, pastaSaida, logDiag, (pctLocal, msg) => {
        const pctTotal = pctBase + Math.floor((pctLocal / 100) * pctRange);
        onProgress(pctTotal, `[UA ${ua}] ${msg}`, { ua, status: 'processando' });
      });
      ok.push(ua);
      onProgress(pctBase + pctRange, `[UA ${ua}] ✅ Concluído`, { ua, status: 'concluido' });
      logDiag(`UA ${ua} OK`);
    } catch (err) {
      if (err.message === 'EXECUCAO_CANCELADA') throw err;
      falhas.push({ ua, motivo: err.message });
      logDiag(`UA ${ua} FALHA: ${err.message}`);
      onProgress(pctBase + pctRange, `[UA ${ua}] ❌ ${err.message}`, { ua, status: 'erro' });
    }
  }

  // ✅ Mensagem consolidada final (só quando rodou todas as 15 UAs)
  if (!uaEspecifica) {
    if (falhas.length === 0) {
      onProgress(100, '[UA 001 a 014 e 099] ✅ Concluído', { status: 'concluido' });
    } else {
      onProgress(100, '[UA 001 a 014 e 099] ⚠ Concluído com falhas', { status: 'concluido' });
    }
  }


  const estado = falhas.length === 0 ? 'ok' : (ok.length > 0 ? 'ok' : 'erro');
  return {
    estado, ok, falhas, arquivo: null,
    mensagem: falhas.length === 0
      ? `${ok.length} UA(s) processada(s) com sucesso.`
      : `${ok.length} OK, ${falhas.length} falha(s): ${falhas.map(f => f.ua).join(', ')}`
  };
}

async function executarUmaUa(orgao, matricula, senha, ua, pastaSaida, logDiag, onProgress) {
  const nomeArquivo = `zbd_lotacao_descricao_${ua}.txt`;
  const caminhoArquivo = path.join(pastaSaida, nomeArquivo);
  let browserInstance = null;

  let _prog = 0;
  let _hb = null;
  const stopHB = () => { if (_hb) { clearInterval(_hb); _hb = null; } };
  const setProg = (pct, msg) => { stopHB(); _prog = Math.max(_prog, pct); onProgress(_prog, msg); };
  const startHB = (target, msg) => {
    stopHB();
    _hb = setInterval(() => {
      if (_prog < target) { _prog = Math.min(target, _prog + 0.4); onProgress(Math.floor(_prog), msg); }
      else stopHB();
    }, 300);
  };

  try {
    logDiag(`[UA ${ua}] Abrindo browser...`);
    const { browser, context, page } = await abrirBrowser(process.cwd());
    browserInstance = browser;

    checkCancel();
    logDiag(`[UA ${ua}] Fazendo login...`);
    await loginSIGRH(page, orgao, matricula, senha, (p, m) => onProgress(Math.floor(p * 0.2), m));
    _prog = 20;
    checkCancel();

    setProg(22, '📂 Abrindo o menu de consulta...');
    await clicarNoFrame(page, 'input[name="EXT"]');
    await page.waitForTimeout(2000);
    await clicarNoFrame(page, 'Consulta', true);
    await page.waitForTimeout(1000);
    await clicarNoFrame(page, 'Consulta Modelos', true);
    await page.waitForTimeout(2000);
    checkCancel();

    setProg(30, '🔎 Procurando o modelo "zbd_lotacao_descricao"...');
    let achou = false;
    for (const frame of page.frames()) {
      const inputBusca = await frame.$('#ctl00_ConteudoCamposConsultar_txtDescricao');
      if (inputBusca) {
        await inputBusca.fill('zbd_lotacao_descricao');
        await page.waitForTimeout(800);
        await frame.click('#ctl00_ConteudoCamposConsultar_btnConsultar');
        achou = true;
        break;
      }
    }
    if (!achou) throw new Error('Campo de busca não encontrado');

    startHB(34, '⏳ Aguardando resultado da busca...');
    await page.waitForTimeout(2000);
    stopHB();

    setProg(38, '🖱️ Selecionando o modelo zbd_lotacao_descricao...');
    await clicarNoFrame(page, 'zbd_lotacao_descricao', true);
    checkCancel();

    setProg(42, '🔧 Abrindo filtros...');
    await clicarNoFrame(page, 'Filtros', true);
    await page.waitForTimeout(1500);

    setProg(46, `🔧 Preenchendo UA ${ua}...`);
    let filtrosOk = false;
    for (const frame of page.frames()) {
      const inputUA = await frame.$('#ctl00_ConteudoCampos_grdFiltro_ctl02_txtValor');
      if (inputUA) {
        await inputUA.click({ clickCount: 3 });
        await inputUA.fill(ua);
        await page.waitForTimeout(400);
        filtrosOk = true;
        break;
      }
    }
    if (!filtrosOk) throw new Error('Campo de UA não encontrado (ctl02)');
    checkCancel();

    setProg(50, '⚙️ Agrupando valores...');
    await clicarNoFrame(page, '#ctl00_ConteudoCampos_lnkAgrupamentos');
    await page.waitForTimeout(1200);

    setProg(52, '⚙️ Adicionando filtro à consulta...');
    await clicarNoFrame(page, '#ctl00_ConteudoCampos_btnAddTodos');
    await page.waitForTimeout(1200);
    checkCancel();

    setProg(54, '📊 Executando a consulta...');
    await clicarNoFrame(page, 'Execução', true);
    await page.waitForTimeout(1500);

    // ✅ FIX CRÍTICO: registra listener de download ANTES de clicar em Confirmar
    logDiag(`[UA ${ua}] Registrando listener de download ANTES do Confirmar (600s)...`);
    const downloadPromise = context.waitForEvent('download', { timeout: 600000 });
    downloadPromise.catch(() => { });

    logDiag(`[UA ${ua}] Clicando em Confirmar (page event, 600s)...`);
    startHB(64, '🔄 Gerando relatório no SIGRH...');
    const [novaJanela] = await Promise.all([
      context.waitForEvent('page', { timeout: 600000 }),
      clicarNoFrame(page, '#ctl00_ConteudoCampos_btnConfirmar')
    ]);
    logDiag(`[UA ${ua}] Nova janela aberta. URL: ${(() => { try { return novaJanela.url(); } catch (_) { return '?'; } })()}`);

    novaJanela.on('console', (msg) => {
      try { const t = msg.text(); if (t && t.length < 300) logDiag(`[UA ${ua}][console] ${t}`); } catch (_) { }
    });
    novaJanela.on('pageerror', (err) => {
      logDiag(`[UA ${ua}][pageerror] ${err.message}`);
    });

    // networkidle com catch (relatório grande pode não chegar a networkidle)
    try {
      await novaJanela.waitForLoadState('networkidle', { timeout: 60000 });
      logDiag(`[UA ${ua}] networkidle ok`);
    } catch (e) {
      logDiag(`[UA ${ua}] networkidle timeout (60s): ${e.message}. Continuando...`);
    }
    await page.waitForTimeout(3000);
    stopHB();
    checkCancel();

    // ✅ Detecção de sessão expirada (login popup)
    if (detectarLoginNoContexto(context)) {
      logDiag(`[UA ${ua}] Sessão expirada detectada`);
      throw new Error('Sessão expirada no SIGRH');
    }

    logDiag(`[UA ${ua}] URL após espera: ${(() => { try { return novaJanela.url(); } catch (_) { return '?'; } })()}`);

    setProg(72, '📥 Aguardando relatório e download...');

    async function tentarBaixar() {
      let urlAtual = '';
      try { urlAtual = novaJanela.url() || ''; } catch (_) { }
      logDiag(`[UA ${ua}] tentarBaixar() iniciado. URL: ${urlAtual}`);
      if (urlAtual.includes('ERRO.aspx')) {
        logDiag(`[UA ${ua}] URL é ERRO.aspx — abortando`);
        return { ok: false, motivo: 'SIGRH retornou página de erro (ERRO.aspx)' };
      }

      // ✅ Polling: aguarda #btnTXT visível OU detecta login popup
      logDiag(`[UA ${ua}] Aguardando #btnTXT (polling 120s)...`);
      const inicioWait = Date.now();
      let btnTxtVisivel = false;
      while (Date.now() - inicioWait < 120000) {
        if (detectarLoginNoContexto(context)) {
          logDiag(`[UA ${ua}] Sessão expirada detectada durante espera de #btnTXT`);
          throw new Error('Sessão expirada no SIGRH');
        }
        try {
          if (await novaJanela.locator('#btnTXT').isVisible()) {
            btnTxtVisivel = true;
            break;
          }
        } catch (_) { }
        await new Promise(r => setTimeout(r, 1000));
      }

      if (btnTxtVisivel) {
        logDiag(`[UA ${ua}] #btnTXT VISÍVEL. Aguardando 3s antes de clicar...`);
        await novaJanela.waitForTimeout(3000);
        logDiag(`[UA ${ua}] Clicando em #btnTXT...`);
        await novaJanela.click('#btnTXT');
        logDiag(`[UA ${ua}] Clique em #btnTXT executado. Aguardando download...`);
      } else {
        logDiag(`[UA ${ua}] #btnTXT NÃO apareceu em 120s. Aguardando auto-download (arquivo grande)...`);
      }

      let download;
      try {
        download = await downloadPromise;
        let nomeSugerido = '?';
        try { nomeSugerido = download.suggestedFilename(); } catch (_) { }
        logDiag(`[UA ${ua}] >>> DOWNLOAD CAPTURADO! Nome sugerido: ${nomeSugerido}`);
      } catch (errDownload) {
        let urlDepois = '';
        try { urlDepois = novaJanela.url() || ''; } catch (_) { }
        logDiag(`[UA ${ua}] >>> TIMEOUT aguardando download: ${errDownload.message}. URL atual: ${urlDepois}`);
        if (urlDepois.includes('ERRO.aspx')) {
          return { ok: false, motivo: 'SIGRH retornou página de erro (ERRO.aspx)' };
        }
        return { ok: false, motivo: `Timeout aguardando download: ${errDownload.message}` };
      }

      const tmp = caminhoArquivo + '.tmp';
      logDiag(`[UA ${ua}] Salvando download em: ${tmp}`);
      try {
        await download.saveAs(tmp);
        logDiag(`[UA ${ua}] saveAs OK. Validando conteúdo...`);
        const conteudo = fs.readFileSync(tmp, 'utf8');
        const linhas = conteudo.split(/\r?\n/).filter(l => l.trim() !== '');
        logDiag(`[UA ${ua}] Linhas no arquivo: ${linhas.length}`);
        if (linhas.length < 2) {
          try { fs.unlinkSync(tmp); } catch (_) { }
          logDiag(`[UA ${ua}] Arquivo vazio — descartado`);
          return { ok: false, motivo: 'Arquivo baixado está vazio (sem linhas de dados)' };
        }
        fs.renameSync(tmp, caminhoArquivo);
        logDiag(`[UA ${ua}] RENOMEADO para: ${caminhoArquivo}`);
        return { ok: true };
      } catch (err) {
        logDiag(`[UA ${ua}] ERRO no saveAs/rename: ${err.message}`);
        try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch (_) { }
        return { ok: false, motivo: `Erro ao salvar arquivo: ${err.message}` };
      }
    }

    let res = await tentarBaixar();
    logDiag(`[UA ${ua}] tentarBaixar() → ${JSON.stringify(res)}`);
    if (!res.ok) {
      throw new Error(`Falha no download: ${res.motivo}`);
    }

    await page.waitForTimeout(800);
    try { await novaJanela.close(); } catch (_) { }
    await browser.close();
    browserInstance = null;
    checkCancel();

    setProg(100, '✅ Concluído');
    return { ok: true, arquivo: nomeArquivo };

  } catch (error) {
    stopHB();
    logDiag(`[UA ${ua}] ERRO GERAL: ${error.message}`);
    if (browserInstance) await browserInstance.close().catch(() => { });
    throw error;
  }
}

module.exports = { executarRobo7, UAS_LISTA };