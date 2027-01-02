// public/assets/scripts/copiar-demonstrativo.js
//
// Botão "Copiar" para visualizador-aposentadoria.
// - Inlina estilos computados (shorthands: border, background, padding, margin)
// - Converte grid/flex-row em <table> real (SEI ignora display:flex/grid)
// - Envolve blocos com fundo/borda em <table bgcolor border> com table-layout:fixed
//   (SEI respeita bg/border em <table>; fixed evita que padding estoure a largura)
// - Badge do header: caixa fica num elemento interno (inline-block), alinhado à base,
//   sem esticar na altura da linha
// - Cópia via execCommand('copy') em área contenteditable off-screen (mesmo mecanismo do Ctrl+C)
//
(function () {
  'use strict';

  function shBorda(cs, lado) {
    const w = cs.getPropertyValue('border-' + lado + '-width');
    const s = cs.getPropertyValue('border-' + lado + '-style');
    const c = cs.getPropertyValue('border-' + lado + '-color');
    if (!w || w === '0px' || s === 'none' || s === 'hidden') return null;
    return w + ' ' + s + ' ' + c;
  }

  function rgbParaHex(rgb) {
    if (!rgb) return null;
    const m = rgb.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
    if (!m) return null;
    return '#' + [m[1], m[2], m[3]].map(n => (+n).toString(16).padStart(2, '0')).join('');
  }

  function aplicarEstilos(origEl, targetEl) {
    const cs = window.getComputedStyle(origEl);

    const bT = shBorda(cs, 'top'), bR = shBorda(cs, 'right'),
      bB = shBorda(cs, 'bottom'), bL = shBorda(cs, 'left');
    if (bT && bT === bR && bR === bB && bB === bL) {
      targetEl.style.border = bT;
    } else {
      if (bT) targetEl.style.borderTop = bT;
      if (bR) targetEl.style.borderRight = bR;
      if (bB) targetEl.style.borderBottom = bB;
      if (bL) targetEl.style.borderLeft = bL;
    }

    const bgColor = cs.backgroundColor;
    if (bgColor && bgColor !== 'rgba(0, 0, 0, 0)' && bgColor !== 'transparent') {
      targetEl.style.backgroundColor = bgColor;
    }
    const bgImage = cs.backgroundImage;
    if (bgImage && bgImage !== 'none') {
      targetEl.style.backgroundImage = bgImage;
    }

    const pT = cs.paddingTop, pR = cs.paddingRight, pB = cs.paddingBottom, pL = cs.paddingLeft;
    if (pT === pR && pR === pB && pB === pL) {
      if (pT !== '0px') targetEl.style.padding = pT;
    } else {
      if (pT !== '0px') targetEl.style.paddingTop = pT;
      if (pR !== '0px') targetEl.style.paddingRight = pR;
      if (pB !== '0px') targetEl.style.paddingBottom = pB;
      if (pL !== '0px') targetEl.style.paddingLeft = pL;
    }

    const mT = cs.marginTop, mR = cs.marginRight, mB = cs.marginBottom, mL = cs.marginLeft;
    if (mT !== '0px' || mR !== '0px' || mB !== '0px' || mL !== '0px') {
      if (mT === mR && mR === mB && mB === mL) targetEl.style.margin = mT;
      else {
        if (mT !== '0px') targetEl.style.marginTop = mT;
        if (mR !== '0px') targetEl.style.marginRight = mR;
        if (mB !== '0px') targetEl.style.marginBottom = mB;
        if (mL !== '0px') targetEl.style.marginLeft = mL;
      }
    }

    const rTL = cs.borderTopLeftRadius, rTR = cs.borderTopRightRadius,
      rBL = cs.borderBottomLeftRadius, rBR = cs.borderBottomRightRadius;
    if (rTL !== '0px' || rTR !== '0px' || rBL !== '0px' || rBR !== '0px') {
      if (rTL === rTR && rTR === rBL && rBL === rBR) targetEl.style.borderRadius = rTL;
      else {
        if (rTL !== '0px') targetEl.style.borderTopLeftRadius = rTL;
        if (rTR !== '0px') targetEl.style.borderTopRightRadius = rTR;
        if (rBL !== '0px') targetEl.style.borderBottomLeftRadius = rBL;
        if (rBR !== '0px') targetEl.style.borderBottomRightRadius = rBR;
      }
    }

    const propsTexto = [
      'color', 'font-family', 'font-size', 'font-weight', 'font-style',
      'text-align', 'line-height', 'letter-spacing', 'text-transform',
      'vertical-align', 'white-space', 'overflow-wrap', 'word-break'
    ];
    for (const p of propsTexto) {
      const v = cs.getPropertyValue(p);
      if (!v || v === 'none' || v === 'normal' || v === 'auto') continue;
      targetEl.style.setProperty(p, v);
    }
    const tdLine = cs.textDecorationLine;
    if (tdLine && tdLine !== 'none') targetEl.style.textDecoration = tdLine;

    const ov = cs.overflow;
    if (ov && ov !== 'visible') targetEl.style.overflow = ov;

    const disp = cs.display;
    if (disp === 'flex' || disp === 'inline-flex' || disp === 'grid' || disp === 'inline-grid') {
      targetEl.style.display = 'block';
    } else if (disp && disp !== 'none') {
      targetEl.style.display = disp;
    }
  }

  function inlinarTodo(origDoc, cloneDoc) {
    const origAll = [origDoc, ...origDoc.querySelectorAll('*')];
    const cloneAll = [cloneDoc, ...cloneDoc.querySelectorAll('*')];
    for (let i = 0; i < origAll.length; i++) {
      aplicarEstilos(origAll[i], cloneAll[i]);
    }
  }

  function converterWrapperEmTabela(origEl, cloneEl, tipo) {
    const cs = window.getComputedStyle(origEl);
    const origChildren = Array.from(origEl.children);
    const cloneChildren = Array.from(cloneEl.children);
    if (!origChildren.length) return;

    const wrapperW = origEl.getBoundingClientRect().width || 1;
    const gapStr = cs.columnGap || cs.gap || '0px';
    const gapM = /([\d.]+)px/.exec(gapStr);
    const gapPx = gapM ? parseFloat(gapM[1]) : 0;

    const table = document.createElement('table');
    table.style.width = '100%';
    table.setAttribute('width', '100%');
    table.style.borderCollapse = 'collapse';
    table.style.borderSpacing = '0';
    table.style.border = 'none';
    table.style.margin = '0';
    table.style.padding = '0';
    table.style.boxSizing = 'border-box';
    if (tipo === 'grid') table.style.tableLayout = 'fixed';

    const tbody = document.createElement('tbody');
    const tr = document.createElement('tr');
    const align = cs.alignItems;
    const verticalAlign = (align === 'center' || align === 'middle') ? 'middle'
      : ((align === 'flex-end' || align === 'end' || align === 'bottom') ? 'bottom' : 'top');
    const widths = origChildren.map(c => (c.getBoundingClientRect().width / wrapperW) * 100);

    cloneChildren.forEach((childClone, i) => {
      const origChild = origChildren[i];
      const td = document.createElement('td');
      td.style.border = 'none';
      td.style.padding = '0';
      td.style.margin = '0';
      td.style.boxSizing = 'border-box';
      td.style.verticalAlign = verticalAlign;

      // ---- Badge do header (último filho do flex-between): caixa no filho, td só alinha ----
      if (tipo === 'flex-between' && i === origChildren.length - 1) {
        // O filho (childClone) já recebeu os estilos computados (fundo, borda, padding, raio).
        // Só garantimos que a caixa fique do tamanho do conteúdo, inline-block, e alinhada à base.
        childClone.style.display = 'inline-block';
        childClone.style.verticalAlign = 'bottom';
        childClone.style.whiteSpace = 'nowrap';

        td.style.width = '1%';
        td.style.textAlign = 'right';
        td.style.verticalAlign = 'bottom';
        td.style.padding = '0';
        td.style.border = 'none';
        td.style.backgroundColor = 'transparent';
        td.style.whiteSpace = 'nowrap';

        td.appendChild(childClone);
        tr.appendChild(td);
        return;
      }

      if (tipo === 'flex-between') {
        if (i === 0) {
          td.style.width = 'auto';
          td.style.textAlign = 'left';
        }
      } else {
        let pct = widths[i] || (100 / origChildren.length);
        if (gapPx > 0 && origChildren.length > 1) {
          const halfPct = (gapPx / 2 / wrapperW) * 100;
          if (i > 0) { td.style.paddingLeft = (gapPx / 2) + 'px'; pct += halfPct; }
          if (i < origChildren.length - 1) { td.style.paddingRight = (gapPx / 2) + 'px'; pct += halfPct; }
        }
        td.style.width = pct.toFixed(2) + '%';
      }

      if (origEl.classList.contains('dados-linha') && i === origChildren.length - 1) {
        if (childClone.style.borderRight) childClone.style.borderRight = 'none';
      }

      td.appendChild(childClone);
      tr.appendChild(td);
    });

    tbody.appendChild(tr);
    table.appendChild(tbody);
    while (cloneEl.firstChild) cloneEl.removeChild(cloneEl.firstChild);
    cloneEl.appendChild(table);
    cloneEl.style.display = 'block';

    if (origEl.classList.contains('dados-linha') && origEl === origEl.parentElement.lastElementChild) {
      cloneEl.style.borderBottom = 'none';
    }
  }

  function converterRequisitos(origReq, cloneReq) {
    const origKids = Array.from(origReq.children);
    const cloneKids = Array.from(cloneReq.children);
    if (!origKids.length) return;

    const titleClone = cloneKids[0];
    const rowsOrig = origKids.slice(1);
    const rowsClone = cloneKids.slice(1);

    const table = document.createElement('table');
    table.style.width = '100%';
    table.style.borderCollapse = 'collapse';
    table.style.borderSpacing = '0';
    table.style.border = 'none';
    table.style.margin = '0';
    table.style.padding = '0';
    table.style.boxSizing = 'border-box';
    table.style.tableLayout = 'fixed';
    const tbody = document.createElement('tbody');

    const trTitle = document.createElement('tr');
    const tdTitle = document.createElement('td');
    tdTitle.colSpan = 2;
    tdTitle.style.border = 'none';
    tdTitle.style.padding = '0';
    tdTitle.style.margin = '0';
    if (titleClone) tdTitle.appendChild(titleClone);
    trTitle.appendChild(tdTitle);
    tbody.appendChild(trTitle);

    rowsOrig.forEach((rowOrig, idx) => {
      const rowClone = rowsClone[idx];
      if (!rowClone) return;
      const spansClone = rowClone.querySelectorAll('span');
      const rcs = window.getComputedStyle(rowOrig);

      const tr = document.createElement('tr');
      const tdL = document.createElement('td');
      const tdR = document.createElement('td');

      const borderBottom = rcs.borderBottomWidth && rcs.borderBottomStyle && rcs.borderBottomColor
        ? rcs.borderBottomWidth + ' ' + rcs.borderBottomStyle + ' ' + rcs.borderBottomColor
        : '1px solid #e2e8f0';

      [tdL, tdR].forEach(td => {
        td.style.borderTop = 'none';
        td.style.borderLeft = 'none';
        td.style.borderRight = 'none';
        td.style.borderBottom = borderBottom;
        td.style.paddingTop = rcs.paddingTop || '4px';
        td.style.paddingBottom = rcs.paddingBottom || '4px';
        td.style.paddingLeft = '0';
        td.style.paddingRight = '0';
        td.style.fontSize = rcs.fontSize || '12px';
        td.style.verticalAlign = 'top';
        td.style.backgroundColor = 'transparent';
      });
      tdL.style.textAlign = 'left';
      tdR.style.textAlign = 'right';
      tdR.style.whiteSpace = 'nowrap';

      if (spansClone[0]) tdL.appendChild(spansClone[0]);
      if (spansClone[1]) tdR.appendChild(spansClone[1]);
      tr.appendChild(tdL);
      tr.appendChild(tdR);
      tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    while (cloneReq.firstChild) cloneReq.removeChild(cloneReq.firstChild);
    cloneReq.appendChild(table);
    cloneReq.style.display = 'block';
  }

  // Envolve div com fundo/borda em <table bgcolor border> (SEI ignora bg/border em div).
  // table-layout: fixed garante que o padding da td não aumente a largura (evita estourar à direita).
  function envolverComTable(origEl, cloneEl) {
    if (!origEl || !cloneEl || !cloneEl.parentNode) return;
    const cs = window.getComputedStyle(origEl);

    const bT = shBorda(cs, 'top'), bR = shBorda(cs, 'right'),
      bB = shBorda(cs, 'bottom'), bL = shBorda(cs, 'left');
    const bg = cs.backgroundColor;
    const hasBg = bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent';
    const padding = cs.padding;
    let margin = cs.margin;
    if (/auto/.test(margin)) margin = '0';
    const radius = cs.borderRadius;

    const table = document.createElement('table');
    table.style.width = '100%';
    table.setAttribute('width', '100%');
    table.style.borderCollapse = 'collapse';
    table.style.borderSpacing = '0';
    table.style.border = 'none';
    table.style.margin = margin && margin !== '0px' ? margin : '0';
    table.style.padding = '0';
    table.style.boxSizing = 'border-box';
    table.style.tableLayout = 'fixed';

    if (hasBg) {
      table.style.backgroundColor = bg;
      const hex = rgbParaHex(bg);
      if (hex) table.setAttribute('bgcolor', hex);
    }

    if (bT && bT === bR && bR === bB && bB === bL) {
      table.style.border = bT;
    } else {
      if (bT) table.style.borderTop = bT;
      if (bR) table.style.borderRight = bR;
      if (bB) table.style.borderBottom = bB;
      if (bL) table.style.borderLeft = bL;
    }

    if (radius && radius !== '0px') {
      table.style.borderRadius = radius;
      table.style.overflow = 'hidden';
    }

    const tbody = document.createElement('tbody');
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.style.border = 'none';
    td.style.padding = padding && padding !== '0px' ? padding : '0';
    td.style.margin = '0';
    td.style.verticalAlign = 'top';
    td.style.backgroundColor = 'transparent';
    td.style.boxSizing = 'border-box';
    td.style.width = '100%';

    while (cloneEl.firstChild) td.appendChild(cloneEl.firstChild);
    tr.appendChild(td);
    tbody.appendChild(tr);
    table.appendChild(tbody);
    cloneEl.parentNode.replaceChild(table, cloneEl);
  }

  function prepararClone() {
    const doc = document.getElementById('doc');
    if (!doc) return null;

    const clone = doc.cloneNode(true);
    clone.removeAttribute('id');

    inlinarTodo(doc, clone);

    function acharReq(root) {
      const divs = root.querySelectorAll('div');
      for (const d of divs) {
        if (d.firstElementChild && d.firstElementChild.textContent.trim().toLowerCase() === 'requisitos'
          && d.children.length > 1) return d;
      }
      return null;
    }
    const origReq = acharReq(doc);
    const cloneReq = acharReq(clone);
    if (origReq && cloneReq) {
      converterRequisitos(origReq, cloneReq);
      envolverComTable(origReq, cloneReq);
    }

    const origHeader = doc.querySelector('.header');
    const cloneHeader = clone.querySelector('.header');
    if (origHeader && cloneHeader) converterWrapperEmTabela(origHeader, cloneHeader, 'flex-between');

    const origLinhas = doc.querySelectorAll('.dados-linha');
    const cloneLinhas = clone.querySelectorAll('.dados-linha');
    for (let i = 0; i < origLinhas.length; i++) {
      if (origLinhas[i] && cloneLinhas[i]) converterWrapperEmTabela(origLinhas[i], cloneLinhas[i], 'grid');
    }

    const origCard = doc.querySelector('.card-elegibilidade');
    const cloneCard = clone.querySelector('.card-elegibilidade');
    if (origCard && cloneCard) {
      const origGrid = Array.from(origCard.children).find(c => {
        const d = window.getComputedStyle(c).display;
        return d === 'grid' || d === 'inline-grid';
      });
      const cloneGrid = cloneCard.children[1];
      if (origGrid && cloneGrid) converterWrapperEmTabela(origGrid, cloneGrid, 'grid');
    }

    ['.card-elegibilidade', '.secao-legislacao'].forEach(sel => {
      const orig = doc.querySelector(sel);
      const cl = clone.querySelector(sel);
      if (orig && cl) envolverComTable(orig, cl);
    });

    const origAll = [doc, ...doc.querySelectorAll('*')];
    const cloneAll = [clone, ...clone.querySelectorAll('*')];
    for (let i = 0; i < origAll.length; i++) {
      const o = origAll[i], c = cloneAll[i];
      if (!c || !c.parentNode) continue;
      const cs = window.getComputedStyle(o);
      const d = cs.display;
      if ((d === 'flex' || d === 'inline-flex') &&
        cs.flexDirection !== 'column' && cs.flexDirection !== 'column-reverse' &&
        o.children.length >= 2 &&
        !o.closest('.card-elegibilidade')) {
        converterWrapperEmTabela(o, c, 'flex-generic');
      }
    }

    clone.style.width = '100%';
    clone.style.maxWidth = '100%';
    clone.style.minHeight = '0';
    clone.style.margin = '0';
    clone.style.padding = '0';
    clone.style.position = 'static';
    clone.style.boxShadow = 'none';
    clone.style.display = 'block';
    clone.style.background = 'white';

    // ===== AJUSTE 1: quadros rosa e cinza sem passar da largura =====
    clone.querySelectorAll(':scope > table').forEach(tabela => {
      const td = tabela.rows[0].cells[0];
      const miolo = document.createElement('div');
      miolo.style.padding = td.style.padding;   // o espaçamento vai para dentro
      td.style.padding = '0';
      while (td.firstChild) miolo.appendChild(td.firstChild);
      td.appendChild(miolo);
      tabela.setAttribute('cellpadding', '0');
    });

    // ===== AJUSTE 2: quadro branco =====
    const celulaBranca = Array.from(clone.querySelectorAll('td')).find(td =>
      td.textContent.trim().startsWith('Requisitos'));
    const quadroBranco = celulaBranca && celulaBranca.querySelector('table');
    if (quadroBranco) {
      // folga à direita e borda cinza
      quadroBranco.style.width = '90%';
      quadroBranco.setAttribute('width', '90%');
      quadroBranco.rows[0].cells[0].style.border = '1px solid #e2e8f0';

      // nomes à esquerda, resultados à direita
      const lista = quadroBranco.querySelector('table');
      lista.style.tableLayout = 'auto';
      // lista ocupa toda a largura, com o mesmo espaço nos dois lados
      lista.style.width = '100%';
      lista.setAttribute('width', '100%');
      quadroBranco.rows[0].cells[0].style.padding = '8px 10px';
      Array.from(lista.rows).slice(1).forEach(linha => {
        const [nome, valor] = linha.cells;
        nome.setAttribute('width', '80%');
        nome.style.width = '80%';
        valor.setAttribute('width', '20%');
        valor.style.width = '20%';
        const direita = document.createElement('div');
        direita.setAttribute('align', 'right');
        direita.style.textAlign = 'right';
        Array.from(valor.children).forEach(e => { e.style.textAlign = 'right'; });
        while (valor.firstChild) direita.appendChild(valor.firstChild);
        valor.appendChild(direita);
      });
    }
        // ===== AJUSTE 3: fundo da caixa "Emitido em" =====
    const selo = clone.querySelector('.header-badge');
    if (selo) {
      const caixa = document.createElement('table');
      caixa.setAttribute('align', 'right');
      caixa.setAttribute('cellpadding', '0');
      caixa.style.cssText = 'border-collapse:collapse; margin-left:auto;';

      const celula = caixa.insertRow().insertCell();
      celula.setAttribute('bgcolor', '#f8fafc');
      celula.style.cssText = 'background-color:#f8fafc; border:1px solid #cbd5e1; padding:4px 8px; ' +
        'font-size:16px; color:#334155; white-space:nowrap;';
      celula.textContent = selo.textContent.trim();

      selo.replaceWith(caixa);
    }

    // ===== AJUSTE 4: borda azul na caixa de legislação =====
    const legislacao = Array.from(clone.querySelectorAll(':scope > table')).find(t =>
      t.textContent.trim().startsWith('De acordo'));
    if (legislacao) {
      // o miolo é a div criada no Ajuste 1
      legislacao.rows[0].cells[0].firstElementChild.style.borderLeft = '3px solid #0a2472';
    }

    
    return clone.outerHTML;
  }

  function toast(msg) {
    let t = document.getElementById('toastCopiarDemonstrativo');
    if (!t) {
      t = document.createElement('div');
      t.id = 'toastCopiarDemonstrativo';
      t.style.cssText = 'position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); background: #1e293b; color: #f1f5f9; padding: 12px 24px; border-radius: 8px; z-index: 99999; font-size: 14px; font-weight: 500; box-shadow: 0 10px 30px rgba(0,0,0,0.35); transition: opacity 0.2s; opacity: 0; pointer-events: none; max-width: 90vw; text-align: center;';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.style.opacity = '1';
    clearTimeout(t._timer);
    t._timer = setTimeout(() => { t.style.opacity = '0'; }, 3000);
  }

  function copiar() {
    const html = prepararClone();
    if (!html) { toast('⚠️ Nenhum demonstrativo carregado.'); return; }
    const htmlFinal = '<p><br></p>' + html + '<p><br></p>';

    const area = document.createElement('div');
    area.setAttribute('contenteditable', 'true');
    area.style.cssText = 'position: fixed; left: -99999px; top: 0; width: 900px; background: white; z-index: -1;';
    area.innerHTML = htmlFinal;
    document.body.appendChild(area);

    const range = document.createRange();
    range.selectNodeContents(area);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);

    let copiou = false;
    try { copiou = document.execCommand('copy'); } catch (e) { }
    sel.removeAllRanges();
    document.body.removeChild(area);

    if (copiou) { toast('✅ Copiado! Cole (Ctrl+V) no SEI, Word ou Gmail.'); return; }

    if (navigator.clipboard && navigator.clipboard.write && typeof ClipboardItem !== 'undefined') {
      try {
        const plain = htmlFinal.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
        const item = new ClipboardItem({
          'text/html': new Blob([htmlFinal], { type: 'text/html' }),
          'text/plain': new Blob([plain], { type: 'text/plain' })
        });
        navigator.clipboard.write([item]).then(() => toast('✅ Copiado (fallback).'))
          .catch(() => toast('❌ Não foi possível copiar.'));
      } catch (e) { toast('❌ Erro ao copiar.'); }
    } else { toast('❌ Não foi possível copiar.'); }
  }

  function injetarBotao() {
    if (document.getElementById('btnCopiarDemonstrativo')) return;
    const btnImprimir = document.querySelector('.btn-imprimir');
    if (!btnImprimir) return;

    const btn = document.createElement('button');
    btn.id = 'btnCopiarDemonstrativo';
    btn.textContent = '📋 Copiar';
    btn.style.cssText = 'position: fixed; top: 20px; padding: 10px 20px; background: #059669; color: #fff; border: none; border-radius: 6px; cursor: pointer; font-size: 14px; font-weight: bold; z-index: 1000; box-shadow: 0 4px 6px rgba(0,0,0,0.2);';
    function posicionar() {
      const rect = btnImprimir.getBoundingClientRect();
      btn.style.left = (rect.right + 10) + 'px';
    }
    posicionar();
    window.addEventListener('resize', posicionar);
    btn.addEventListener('click', copiar);
    btnImprimir.parentNode.insertBefore(btn, btnImprimir.nextSibling);
  }

  const style = document.createElement('style');
  style.textContent = '@media print { #btnCopiarDemonstrativo { display: none !important; } }';
  document.head.appendChild(style);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', injetarBotao);
  else injetarBotao();
})();