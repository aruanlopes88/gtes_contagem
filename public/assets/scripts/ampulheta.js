// public/assets/scripts/ampulheta.js
(function () {
  'use strict';

  const DURACAO_CICLO_MS = 5000;
  const DURACAO_VIRADA_MS = 700;
  const INTERVALO_ENTRE_CLIQUES_MS = 1500;
  // Preferência lida do localStorage: default = desligado.
  function usarBichinho() {
    try { return localStorage.getItem('ampulheta_mascote') === 'true'; }
    catch (e) { return false; }
  }
  const DURACAO_PULO_MS = 500;
  const ACOES_INTERVALO_MS = [1200, 3000];
  const DURACAO_MINIMA_PADRAO_MS = 3000;

  const movimentoReduzido = window.matchMedia('(prefers-reduced-motion: reduce)');

  const e = {
    ativo: false, contador: 0, raiz: null, vidro: null, rot: null, botao: null,
    fase: 'escoar', inicio: 0, p0: 0, raf: 0, ultimoClique: -Infinity,
    focoAnterior: null, inertes: [], overflowAnterior: '', bicho: null, timerBicho: 0, timerAcao: 0, ultimaAcao: '', durAcao: 0
  };

  const limitar = (v) => Math.max(0, Math.min(1, v));

  function criarDom() {
    const raiz = document.createElement('div');
    raiz.className = 'ampl-raiz';
    raiz.setAttribute('role', 'dialog');
    raiz.setAttribute('aria-modal', 'true');
    raiz.setAttribute('aria-busy', 'true');
    raiz.setAttribute('aria-labelledby', 'ampl-titulo');
    raiz.setAttribute('aria-describedby', 'ampl-dica');
    raiz.innerHTML =
      '<section class="ampl-painel">' +
      '<button type="button" class="ampl-botao" aria-label="Virar a ampulheta">' +
      '<span class="ampl-vidro" aria-hidden="true">' +
      '<span class="ampl-rot">' +
      '<span class="ampl-tampa ampl-tampa--sup"></span>' +
      '<span class="ampl-bulbo ampl-bulbo--sup"><span class="ampl-areia ampl-areia--sup"></span></span>' +
      '<span class="ampl-gargalo"></span>' +
      '<span class="ampl-bulbo ampl-bulbo--inf"><span class="ampl-areia ampl-areia--inf"></span></span>' +
      '<span class="ampl-fluxo"></span>' +
      '<span class="ampl-tampa ampl-tampa--inf"></span>' +
      '</span>' +
      (usarBichinho() ? BICHO_HTML : '') +
      '</span>' +
      '</button>' +
      '<h2 class="ampl-titulo" id="ampl-titulo">Processando</h2>' +
      '<p class="ampl-dica" id="ampl-dica">Aguarde a conclusão. Toque na ampulheta para virá-la.</p>' +
      '<span class="ampl-oculto-visual" role="status">Processamento em andamento</span>' +
      '</section>';

    e.raiz = raiz;
    e.botao = raiz.querySelector('.ampl-botao');
    e.vidro = raiz.querySelector('.ampl-vidro');
    e.rot = raiz.querySelector('.ampl-rot');
    e.bicho = raiz.querySelector('.ampl-bicho');

    e.botao.addEventListener('click', aoClicar);
    raiz.addEventListener('keydown', function (ev) {
      if (ev.key === 'Tab') { ev.preventDefault(); e.botao.focus(); }
    });
    return raiz;
  }

  function bloquearAplicacao() {
    e.inertes = [];
    Array.prototype.forEach.call(document.body.children, function (el) {
      if (el === e.raiz || el.inert) return;
      el.inert = true;
      e.inertes.push(el);
    });
    e.overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }

  function liberarAplicacao() {
    e.inertes.forEach(function (el) { el.inert = false; });
    e.inertes = [];
    document.body.style.overflow = e.overflowAnterior;
  }

  function aplicar(ft, fb, fluxo, graus, elevacao) {
    const st = e.vidro.style;
    st.setProperty('--ampl-ft', ft.toFixed(4));
    st.setProperty('--ampl-fb', fb.toFixed(4));
    st.setProperty('--ampl-cav', (limitar((1 - ft) * 6) * limitar(ft * 6)).toFixed(3));
    st.setProperty('--ampl-mon', (limitar(fb * 8) * limitar((1 - fb) * 8)).toFixed(3));
    st.setProperty('--ampl-fl', fluxo);
    e.rot.style.transform = graus ? 'rotate(' + graus.toFixed(2) + 'deg) scale(' + (1 + elevacao).toFixed(3) + ')' : '';
  }

  const alturaTopo = (p) => Math.sqrt(1 - p);

  function progressoAtual(agora) {
    return e.fase === 'escoar' ? limitar((agora - e.inicio) / DURACAO_CICLO_MS) : 1;
  }

  function quadro(agora) {
    e.raf = 0;
    if (!e.ativo) return;

    if (e.fase === 'escoar') {
      const p = progressoAtual(agora);
      const ft = alturaTopo(p);
      aplicar(ft, 1 - ft, p < 1 ? 1 : 0, 0, 0);
      if (p >= 1) virarAmpulheta();
    } else if (e.fase === 'pulo') {
      const ft = alturaTopo(e.p0);
      aplicar(ft, 1 - ft, 0, 0, 0);
      if (agora - e.inicio >= DURACAO_PULO_MS) iniciarVirada();
    } else {
      const w = limitar((agora - e.inicio) / DURACAO_VIRADA_MS);
      if (w >= 1) {
        iniciarCiclo();
      } else {
        const t = w < .5 ? 4 * w * w * w : 1 - Math.pow(-2 * w + 2, 3) / 2;
        const ft0 = alturaTopo(e.p0), fb0 = 1 - ft0;
        aplicar(ft0 * (1 - t), fb0 + (1 - fb0) * t, 0, 180 * t, .07 * Math.sin(Math.PI * w));
      }
    }
    garantirLoop();
  }

  function garantirLoop() {
    if (e.ativo && !e.raf) e.raf = requestAnimationFrame(quadro);
  }

  const BICHO_HTML =
    '<span class="ampl-bicho"><i class="ampl-ant"></i>' +
    '<span class="ampl-bicho-corpo"><i class="ampl-olho"></i><i class="ampl-olho"></i></span>' +
    '<i class="ampl-bochecha ampl-bochecha--e"></i><i class="ampl-bochecha ampl-bochecha--d"></i>' +
    '<i class="ampl-braco ampl-braco--e"></i><i class="ampl-braco ampl-braco--d"></i>' +
    '<i class="ampl-pe ampl-pe--e"></i><i class="ampl-pe ampl-pe--d"></i></span>';

  const ACOES = [['acena', 1300], ['pula', 700], ['cambalhota', 800], ['dancar', 1800], ['dormir', 2400],
  ['surpreso', 1100], ['pirueta', 900], ['espreguicar', 1600], ['aplaudir', 1800], ['feliz', 1400]];

  function acao(nome, ms) {
    const b = e.bicho;
    if (!b || movimentoReduzido.matches) return;
    clearTimeout(e.timerAcao);
    b.className = 'ampl-bicho';
    void b.offsetWidth;
    b.style.animationDuration = (nome === 'pula' || nome === 'cambalhota') ? ms + 'ms' : '';
    b.classList.add('ampl-bicho--' + nome);
    e.timerAcao = setTimeout(function () { if (e.bicho === b) b.className = 'ampl-bicho'; }, ms);
  }

  function sortearAcao() {
    if (!e.ativo || e.fase !== 'escoar' || !e.bicho) return;
    let a;
    do { a = ACOES[Math.floor(Math.random() * ACOES.length)]; } while (a[0] === e.ultimaAcao);
    e.ultimaAcao = a[0];
    e.durAcao = a[1];
    acao(a[0], a[1]);
  }

  function agendarAcao(imediato) {
    clearTimeout(e.timerBicho);
    if (!e.bicho || movimentoReduzido.matches) return;
    if (imediato) sortearAcao();
    const pausa = ACOES_INTERVALO_MS[0] + Math.random() * (ACOES_INTERVALO_MS[1] - ACOES_INTERVALO_MS[0]);
    e.timerBicho = setTimeout(function () { sortearAcao(); agendarAcao(); }, e.durAcao + pausa);
  }

  function olharPara(ev) {
    const b = e.bicho;
    if (!b) return;
    const r = b.getBoundingClientRect();
    const dx = ev.clientX - (r.left + r.width / 2), dy = ev.clientY - (r.top + r.height * .4);
    const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 120);
    b.style.setProperty('--ampl-ox', (dx / d * 2.2 * k).toFixed(2) + 'px');
    b.style.setProperty('--ampl-oy', (dy / d * 2.8 * k).toFixed(2) + 'px');
  }

  function iniciarCiclo() {
    if (!e.ativo) return;
    e.fase = 'escoar';
    e.inicio = performance.now();
    aplicar(1, 0, 1, 0, 0);
    agendarAcao(true);
    garantirLoop();
  }

  function virarAmpulheta() {
    if (!e.ativo || e.fase !== 'escoar') return false;
    if (movimentoReduzido.matches) { iniciarCiclo(); return true; }
    e.p0 = progressoAtual(performance.now());
    e.fase = 'pulo';
    e.inicio = performance.now();
    acao('pula', DURACAO_PULO_MS);
    garantirLoop();
    return true;
  }

  function iniciarVirada() {
    const agora = performance.now();
    e.fase = 'virando';
    e.inicio = agora;
    acao('cambalhota', DURACAO_VIRADA_MS);
    garantirLoop();
    return true;
  }

  function mostrarAmpulheta() {
    e.contador++;
    if (e.ativo) return;
    e.ativo = true;
    e.ultimoClique = -Infinity;
    e.focoAnterior = document.activeElement;
    document.body.appendChild(criarDom());
    bloquearAplicacao();
    void e.raiz.offsetWidth;
    e.raiz.classList.add('ampl-raiz--visivel');
    e.botao.focus({ preventScroll: true });
    if (e.bicho && !movimentoReduzido.matches) document.addEventListener('pointermove', olharPara, { passive: true });
    iniciarCiclo();
  }

  function ocultarAmpulheta(forcar) {
    if (!e.ativo) return;
    e.contador = forcar ? 0 : Math.max(0, e.contador - 1);
    if (e.contador > 0) return;

    e.ativo = false;
    cancelAnimationFrame(e.raf);
    e.raf = 0;
    clearTimeout(e.timerBicho);
    clearTimeout(e.timerAcao);
    document.removeEventListener('pointermove', olharPara);

    const raiz = e.raiz;
    e.raiz = e.vidro = e.rot = e.botao = e.bicho = null;
    raiz.setAttribute('aria-hidden', 'true');
    raiz.inert = true;
    raiz.classList.remove('ampl-raiz--visivel');
    if (movimentoReduzido.matches) raiz.remove(); else setTimeout(function () { raiz.remove(); }, 220);

    liberarAplicacao();
    const foco = e.focoAnterior;
    e.focoAnterior = null;
    if (foco && document.contains(foco) && typeof foco.focus === 'function') foco.focus({ preventScroll: true });
  }

  // CORRIGIDO: aceita minMs (padrão 3000). Se a tarefa terminar antes,
  // completa o tempo restante. Se demorar mais, respeita o tempo da tarefa.
  async function comAmpulheta(tarefa, minMs) {
    minMs = (typeof minMs === 'number' && minMs > 0) ? minMs : DURACAO_MINIMA_PADRAO_MS;
    mostrarAmpulheta();
    const inicio = performance.now();
    try {
      const resultado = await tarefa();
      const decorrido = performance.now() - inicio;
      if (decorrido < minMs) {
        await new Promise(function (r) { setTimeout(r, minMs - decorrido); });
      }
      return resultado;
    } finally {
      ocultarAmpulheta();
    }
  }

  function aoClicar() {
    const agora = performance.now();
    if (agora - e.ultimoClique < INTERVALO_ENTRE_CLIQUES_MS) return;
    if (virarAmpulheta()) e.ultimoClique = agora;
  }

  window.mostrarAmpulheta = mostrarAmpulheta;
  window.virarAmpulheta = virarAmpulheta;
  window.ocultarAmpulheta = ocultarAmpulheta;
  window.iniciarCiclo = iniciarCiclo;
  window.comAmpulheta = comAmpulheta;
})();