// robos/robo1-ficha.js
const fs = require('fs');
const path = require('path');
const { checkCancel, log, clicarNoFrame, abrirBrowser, detectarLoginNoContexto } = require('../utils/helpers');
const { loginSIGRH } = require('../utils/login');

async function executarRobo1(orgao, matricula, senha, onProgress, PASTA_RELATORIOS, SUBPASTAS) {
  const nomeArquivo = 'zbd_cadastro.txt';
  const caminhoArquivo = path.join(SUBPASTAS.cadastro, nomeArquivo);
  let browserInstance = null;

  if (!fs.existsSync(SUBPASTAS.cadastro)) fs.mkdirSync(SUBPASTAS.cadastro, { recursive: true });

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

    setProg(25, '📂 Abrindo Consulta → Consulta Modelos...');
    await clicarNoFrame(page, 'Consulta', true);
    await page.waitForTimeout(1000);
    await clicarNoFrame(page, 'Consulta Modelos', true);
    await page.waitForTimeout(2000);
    checkCancel();

    setProg(30, '🔎 Procurando o modelo "zbd_cadastro"...');
    let achou = false;
    for (const frame of page.frames()) {
      const inputBusca = await frame.$('#ctl00_ConteudoCamposConsultar_txtDescricao');
      if (inputBusca) {
        await inputBusca.fill('zbd_cadastro');
        await page.waitForTimeout(1000);
        await frame.click('#ctl00_ConteudoCamposConsultar_btnConsultar');
        achou = true;
        break;
      }
    }
    if (!achou) throw new Error('Campo de busca não encontrado');

    setProg(34, '⏳ Aguardando resultado da busca...');
    startHB(38, '⏳ Aguardando resultado da busca...');
    await page.waitForTimeout(2000);
    stopHB();

    setProg(40, '🖱️ Selecionando o modelo zbd_cadastro...');
    await clicarNoFrame(page, 'zbd_cadastro', true);
    checkCancel();

    setProg(44, '🔧 Abrindo filtros...');
    await clicarNoFrame(page, 'Filtros', true);
    await page.waitForTimeout(1500);

    setProg(48, '🔧 Preenchendo filtros (referências MMAAAA)...');
    const mesAno = (new Date().getMonth() + 1).toString().padStart(2, '0') + new Date().getFullYear();
    let filtrosOk = false;
    for (const frame of page.frames()) {
      const ref1 = await frame.$('#ctl00_ConteudoCampos_grdFiltro_ctl15_txtValor');
      if (ref1) {
        await ref1.click({ clickCount: 3 });
        await ref1.fill(mesAno);
        await page.waitForTimeout(400);
        const ref2 = await frame.$('#ctl00_ConteudoCampos_grdFiltro_ctl17_txtValor');
        if (ref2) {
          await ref2.click({ clickCount: 3 });
          await ref2.fill(mesAno);
          await page.waitForTimeout(400);
        }
        filtrosOk = true;
        break;
      }
    }
    if (!filtrosOk) throw new Error('Campos de filtro não encontrados (ctl15/ctl17)');

    setProg(50, '⚙️ Agrupando valores...');
    await clicarNoFrame(page, '#ctl00_ConteudoCampos_lnkAgrupamentos');
    await page.waitForTimeout(1500);

    setProg(51, '⚙️ Adicionando filtro à consulta...');
    await clicarNoFrame(page, '#ctl00_ConteudoCampos_btnAddTodos');
    await page.waitForTimeout(1500);
    checkCancel();

    setProg(52, '📊 Executando a consulta...');
    await clicarNoFrame(page, 'Execução', true);
    await page.waitForTimeout(1500);

    // ✅ FIX A: registra listener de download ANTES do Confirm
    const downloadPromise = context.waitForEvent('download', { timeout: 300000 });
    downloadPromise.catch(() => { });

    setProg(56, '🔄 Gerando relatório no SIGRH...');
    startHB(69, '🔄 Gerando relatório no SIGRH...');
    const [novaJanela] = await Promise.all([
      context.waitForEvent('page', { timeout: 600000 }),
      clicarNoFrame(page, '#ctl00_ConteudoCampos_btnConfirmar')
    ]);

    // ✅ FIX B: networkidle com timeout + catch (relatório grande pode não chegar)
    try {
      await novaJanela.waitForLoadState('networkidle', { timeout: 60000 });
    } catch (_) { /* continua — listener de download já está ativo */ }
    await page.waitForTimeout(3000);
    stopHB();
    checkCancel();

    // ✅ Detecção imediata de sessão expirada (login popup)
    if (detectarLoginNoContexto(context)) {
      throw new Error('Sessão expirada no SIGRH');
    }

    novaJanela.on('console', (msg) => {
      try { const t = msg.text(); if (t && t.length < 300) log(`[robo1][console] ${t}`); } catch (_) { }
    });
    novaJanela.on('pageerror', (err) => log(`[robo1][pageerror] ${err.message}`));

    setProg(72, '📥 Aguardando relatório e download...');

    async function tentarBaixar() {
      let urlAtual = '';
      try { urlAtual = novaJanela.url() || ''; } catch (_) { }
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
          if (await novaJanela.locator('#btnTXT').isVisible()) {
            btnTxtVisivel = true;
            break;
          }
        } catch (_) { }
        await new Promise(r => setTimeout(r, 1000));
      }

      if (btnTxtVisivel) {
        log(`[roboN] #btnTXT visível — aguardando 3s antes de clicar...`);
        await novaJanela.waitForTimeout(3000);
        log(`[roboN] Clicando em #btnTXT...`);
        await novaJanela.click('#btnTXT');
        log(`[roboN] Botão clicado — aguardando download...`);
      } else {
        log(`[roboN] #btnTXT não apareceu em 120s — aguardando auto-download (arquivo grande)...`);
      }

      let download;
      try {
        download = await downloadPromise;
      } catch (errDownload) {
        let urlDepois = '';
        try { urlDepois = novaJanela.url() || ''; } catch (_) { }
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
        estadoFinal = 'ok'; mensagemFinal = 'Ficha cadastral obtida.';
      } else {
        estadoFinal = 'vazio'; mensagemFinal = 'Ficha sem dados.';
      }
    } else {
      estadoFinal = 'erro'; mensagemFinal = 'Arquivo TXT não foi baixado.';
    }

    setProg(100, estadoFinal === 'ok' ? '✅ Dados cadastrais baixados!' : '⚠ Finalizado.');
    return { estado: estadoFinal, arquivo: nomeArquivo, mensagem: mensagemFinal };

  } catch (error) {
    stopHB();
    log(`Erro no Robô 1: ${error.message}`);
    if (browserInstance) await browserInstance.close().catch(() => { });
    return { estado: 'erro', erro: error.message, arquivo: nomeArquivo, mensagem: error.message };
  }
}

module.exports = { executarRobo1 };