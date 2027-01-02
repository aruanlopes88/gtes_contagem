// robos/robo6-lotacoes.js
const fs = require('fs');
const path = require('path');
const { checkCancel, log, clicarNoFrame, abrirBrowser, detectarLoginNoContexto } = require('../utils/helpers');
const { loginSIGRH } = require('../utils/login');

async function executarRobo6(orgao, matricula, senha, onProgress, PASTA_RELATORIOS, SUBPASTAS) {
  const nomeArquivo = 'zbd_lotacoes.txt';
  const caminhoArquivo = path.join(SUBPASTAS.lotacoes, nomeArquivo);
  let browserInstance = null;

  if (!fs.existsSync(SUBPASTAS.lotacoes)) fs.mkdirSync(SUBPASTAS.lotacoes, { recursive: true });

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
    const { browser, context, page } = await abrirBrowser(process.cwd());
    browserInstance = browser;

    checkCancel();
    await loginSIGRH(page, orgao, matricula, senha, onProgress);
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

    setProg(28, '🔎 Procurando o modelo "zbd_lotacoes"...');
    let achou = false;
    for (const frame of page.frames()) {
      const inputBusca = await frame.$('#ctl00_ConteudoCamposConsultar_txtDescricao');
      if (inputBusca) {
        await inputBusca.fill('zbd_lotacoes');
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

    setProg(38, '🖱️ Selecionando o modelo zbd_lotacoes...');
    await clicarNoFrame(page, 'zbd_lotacoes', true);
    checkCancel();

    setProg(42, '🔧 Abrindo filtros...');
    await clicarNoFrame(page, 'Filtros', true);
    await page.waitForTimeout(1500);

    // Campos já vêm preenchidos pelo SIGRH. Não preencher nada.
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

    // ✅ FIX A
    const downloadPromise = context.waitForEvent('download', { timeout: 300000 });
    downloadPromise.catch(() => { });

    startHB(64, '🔄 Gerando relatório de lotações...');
    const [janelaLot] = await Promise.all([
      context.waitForEvent('page', { timeout: 600000 }),
      clicarNoFrame(page, '#ctl00_ConteudoCampos_btnConfirmar')
    ]);
    try {
      await janelaLot.waitForLoadState('networkidle', { timeout: 60000 });
    } catch (_) { }
    await page.waitForTimeout(3000);
    stopHB();
    checkCancel();

    // ✅ Detecção imediata de sessão expirada (login popup)
    if (detectarLoginNoContexto(context)) {
      throw new Error('Sessão expirada no SIGRH');
    }

    janelaLot.on('console', (msg) => {
      try { const t = msg.text(); if (t && t.length < 300) log(`[robo6][console] ${t}`); } catch (_) { }
    });
    janelaLot.on('pageerror', (err) => log(`[robo6][pageerror] ${err.message}`));

    setProg(66, '📥 Aguardando relatório e download...');

    async function tentarBaixar() {
      let urlAtual = '';
      try { urlAtual = janelaLot.url() || ''; } catch (_) { }
      if (urlAtual.includes('ERRO.aspx')) {
        return { ok: false, motivo: 'SIGRH retornou página de erro (ERRO.aspx)' };
      }

      // ✅ Polling: aguarda #btnTXT visível OU detecta login popup (sessão expirada)
      const inicioWait = Date.now();
      let btnTxtVisivel = false;
      while (Date.now() - inicioWait < 120000) {
        if (detectarLoginNoContexto(context)) {
          throw new Error('Sessão expirada no SIGRH');
        }
        try {
          if (await janelaLot.locator('#btnTXT').isVisible()) {
            btnTxtVisivel = true;
            break;
          }
        } catch (_) { }
        await new Promise(r => setTimeout(r, 1000));
      }

      if (btnTxtVisivel) {
        log(`[roboN] #btnTXT visível — aguardando 3s antes de clicar...`);
        await janelaLot.waitForTimeout(3000);
        log(`[roboN] Clicando em #btnTXT...`);
        await janelaLot.click('#btnTXT');
        log(`[roboN] Botão clicado — aguardando download...`);
      } else {
        log(`[roboN] #btnTXT não apareceu em 120s — aguardando auto-download (arquivo grande)...`);
      }

      let download;
      try {
        download = await downloadPromise;
      } catch (errDownload) {
        let urlDepois = '';
        try { urlDepois = janelaLot.url() || ''; } catch (_) { }
        if (urlDepois.includes('ERRO.aspx')) {
          return { ok: false, motivo: 'SIGRH retornou página de erro (ERRO.aspx)' };
        }
        return { ok: false, motivo: `Timeout aguardando download: ${errDownload.message}` };
      }

      const tmp = caminhoArquivo + '.tmp';
      try {
        await download.saveAs(tmp);
        const conteudo = fs.readFileSync(tmp, 'utf8');
        const linhas = conteudo.split(/\r?\n/).filter(l => l.trim() !== '');
        if (linhas.length < 2) {
          try { fs.unlinkSync(tmp); } catch (_) { }
          return { ok: false, motivo: 'Arquivo baixado está vazio (sem linhas de dados)' };
        }
        fs.renameSync(tmp, caminhoArquivo);
        return { ok: true };
      } catch (err) {
        try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch (_) { }
        return { ok: false, motivo: `Erro ao salvar arquivo: ${err.message}` };
      }
    }

    let res = await tentarBaixar();
    if (!res.ok) throw new Error(`Falha no download: ${res.motivo}`);

    await page.waitForTimeout(800);
    try { await janelaLot.close(); } catch (_) { }
    await browser.close();
    browserInstance = null;
    checkCancel();

    setProg(92, '📝 Consolidando arquivo...');
    let estadoFinal = 'vazio';
    let mensagemFinal = 'TXT sem linha de dados.';
    if (fs.existsSync(caminhoArquivo)) {
      const conteudoFinal = fs.readFileSync(caminhoArquivo, 'utf8');
      const linhas = conteudoFinal.split(/\r?\n/).filter(l => l.trim() !== '');
      if (linhas.length >= 2) {
        estadoFinal = 'ok'; mensagemFinal = 'Lotações obtidas.';
      } else {
        estadoFinal = 'vazio'; mensagemFinal = 'Sem lotações.';
      }
    } else {
      estadoFinal = 'erro'; mensagemFinal = 'Arquivo TXT de lotações não foi baixado.';
    }

    setProg(100, estadoFinal === 'ok' ? '✅ Lotações baixadas!' : '⚠ Finalizado.');
    return { estado: estadoFinal, arquivo: nomeArquivo, mensagem: mensagemFinal };

  } catch (error) {
    stopHB();
    log(`Erro no Robô 6: ${error.message}`);
    if (browserInstance) await browserInstance.close().catch(() => { });
    return { estado: 'erro', erro: error.message, arquivo: nomeArquivo, mensagem: error.message };
  }
}

module.exports = { executarRobo6 };