// public/assets/scripts/intervencao-manual.js

let dadosIntervencao = [];
let dadosLicenca = [];
let dirtyIntervencao = false;
let dirtyLicenca = false;

// ===== FUNÇÃO AUXILIAR DE MODAL (SUBSTITUI O ALERT) =====
function mostrarAviso(titulo, mensagem, callbackOk, callbackCancelar) {
    const modal = document.getElementById('modalErro');
    document.getElementById('modalTitulo').textContent = titulo;
    document.getElementById('modalMensagem').innerHTML = mensagem;

    const btnCancelar = document.getElementById('modalBtnCancelar');
    const btnOk = document.getElementById('modalBtnFechar');

    btnCancelar.onclick = null;
    btnOk.onclick = null;

    if (callbackCancelar) {
        btnCancelar.style.display = 'inline-flex';
        btnCancelar.onclick = () => {
            modal.classList.remove('active');
            if (callbackCancelar) callbackCancelar();
        };
    } else {
        btnCancelar.style.display = 'none';
    }

    btnOk.onclick = () => {
        modal.classList.remove('active');
        if (callbackOk) callbackOk();
    };

    modal.classList.add('active');
}

// ===== CONTROLE DE AJUDA =====

function abrirModalAjuda() {
    document.getElementById('modalAjuda').classList.add('active');
}

function fecharModalAjuda() {
    document.getElementById('modalAjuda').classList.remove('active');
}

function abrirModalAjudaLicenca() {
    document.getElementById('modalAjudaLicenca').classList.add('active');
}

function fecharModalAjudaLicenca() {
    document.getElementById('modalAjudaLicenca').classList.remove('active');
}

// ===== CARREGAR DADOS DO JSON =====
function carregarDadosDoJSON() {
    if (typeof dadosFicha !== 'undefined' && dadosFicha) {
        dadosIntervencao = Array.isArray(dadosFicha.intervencoes_manuais) ? [...dadosFicha.intervencoes_manuais] : [];
        dadosLicenca = Array.isArray(dadosFicha.licencas_medicas_manuais) ? [...dadosFicha.licencas_medicas_manuais] : [];
    } else {
        dadosIntervencao = [];
        dadosLicenca = [];
    }
}

// ===== BOLINHA DE ALERTA NO BOTÃO "INTERVENÇÃO MANUAL" =====
function atualizarBolinhaIntervencao() {
    const badge = document.getElementById('badgeIntervencao');
    if (!badge) return;
    const temDados = (typeof dadosFicha !== 'undefined' && dadosFicha && (
        (Array.isArray(dadosFicha.intervencoes_manuais) && dadosFicha.intervencoes_manuais.length > 0) ||
        (Array.isArray(dadosFicha.licencas_medicas_manuais) && dadosFicha.licencas_medicas_manuais.length > 0)
    ));
    badge.style.display = temDados ? 'flex' : 'none';
}

// Observa mudanças no botão "Intervenção Manual" (disabled) para atualizar a bolinha
(function observarBotaoIntervencao() {
    const btn = document.getElementById('btnIntervencaoManual');
    if (!btn) return;
    const observer = new MutationObserver(() => {
        atualizarBolinhaIntervencao();
    });
    observer.observe(btn, { attributes: true, attributeFilter: ['disabled'] });
    atualizarBolinhaIntervencao();
})();

// ===== VERIFICA CARREIRA (PROFESSOR vs ASSISTÊNCIA) =====
function isProfessorCarreira() {
    try {
        if (typeof dadosFicha !== 'undefined' && dadosFicha) {
            const cargo = (dadosFicha.cadastro && dadosFicha.cadastro.cargo) || '';
            if (/PROFESSOR|MAGIST|MAGISTERIO|DOCENTE|PROF\./i.test(cargo)) return true;
            const lots = dadosFicha.lotacoes || [];
            if (lots.some(l => /PROFESSOR|MAGIST|MAGISTERIO|DOCENTE|PROF\./i.test(l.cargo || ''))) return true;
        }
    } catch (e) { }
    if (window.calculosGlobais && window.calculosGlobais.tempoMagisterioDias > 0) return true;
    return false;
}

// ===== CONTROLE DE ABAS =====
function trocarAba(aba) {
    const abaLot = document.getElementById('aba-lotacao');
    const abaLic = document.getElementById('aba-licenca');
    const tabLot = document.querySelector('[data-aba="lotacao"]');
    const tabLic = document.querySelector('[data-aba="licenca"]');
    const isProf = isProfessorCarreira();

    if (aba === 'licenca') {
        abaLot.style.display = 'none';
        abaLic.style.display = 'flex';
        tabLot.classList.remove('active');
        tabLic.classList.add('active');

        const avisoLic = document.getElementById('aviso-carreira-licenca');
        const btnInserirLic = document.getElementById('btnInserirLicenca');

        if (!isProf) {
            if (avisoLic) avisoLic.style.display = 'block';
            if (btnInserirLic) btnInserirLic.disabled = true;
        } else {
            if (avisoLic) avisoLic.style.display = 'none';
            if (btnInserirLic) btnInserirLic.disabled = false;
        }
        atualizarTabelaLicenca();
    } else {
        abaLot.style.display = 'flex';
        abaLic.style.display = 'none';
        tabLic.classList.remove('active');
        tabLot.classList.add('active');

        const avisoLot = document.getElementById('aviso-carreira-lotacao');
        const btnInserirLot = document.querySelector('button[onclick="abrirModalInserirTexto()"]');
        const tbody = document.getElementById('tbody-intervencao');

        if (!isProf) {
            if (avisoLot) avisoLot.style.display = 'block';
            if (btnInserirLot) {
                btnInserirLot.disabled = true;
                btnInserirLot.title = 'Disponível apenas para carreira de magistério.';
            }
            if (dadosIntervencao.length === 0) {
                tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 20px; color: #64748b;">Nenhum dado inserido.</td></tr>';
                document.getElementById('total-geral-intervencao').textContent = '0 dias';
                document.getElementById('tempo-especial').textContent = '0';
                document.getElementById('tempo-nao-especial').textContent = '0';
                document.getElementById('btnAplicarIntervencao').disabled = true;
            } else {
                atualizarTabelaIntervencao();
            }
        } else {
            if (avisoLot) avisoLot.style.display = 'none';
            const diasGap = (window.calculosGlobais && window.calculosGlobais.diasGapMag) ? window.calculosGlobais.diasGapMag : 0;
            if (dadosIntervencao.length > 0) {
                // Se há dados salvos no JSON, mostra mesmo com gap 0 (só bloqueia "Inserir Dados")
                if (btnInserirLot) {
                    btnInserirLot.disabled = diasGap <= 0;
                    btnInserirLot.title = diasGap <= 0 ? 'Este servidor não possui Lotações não contabilizadas para intervir.' : '';
                }
                atualizarTabelaIntervencao();
            } else if (diasGap <= 0) {
                if (btnInserirLot) {
                    btnInserirLot.disabled = true;
                    btnInserirLot.title = 'Este servidor não possui Lotações não contabilizadas para intervir.';
                }
                tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 20px; color: #dc2626; font-weight: 600;">Não há períodos não contabilizados (Gap) para este servidor.</td></tr>';
                document.getElementById('total-geral-intervencao').textContent = '0 dias';
                document.getElementById('tempo-especial').textContent = '0';
                document.getElementById('tempo-nao-especial').textContent = '0';
                document.getElementById('btnAplicarIntervencao').disabled = true;
            } else {
                if (btnInserirLot) {
                    btnInserirLot.disabled = false;
                    btnInserirLot.title = '';
                }
                atualizarTabelaIntervencao();
            }
        }
    }
}

// ===== CONTROLE DE MODAIS =====

function abrirModalIntervencao() {
    document.getElementById('modalIntervencao').classList.add('active');
    document.body.classList.add('modal-open');
    carregarDadosDoJSON();
    dirtyIntervencao = false;
    dirtyLicenca = false;
    trocarAba('lotacao');
}

function cancelarIntervencao() {
    const temDados = dadosIntervencao.length > 0 || dadosLicenca.length > 0;
    if (temDados) {
        mostrarAviso(
            'Cancelar Intervenção',
            'Deseja realmente cancelar? Os dados não aplicados serão perdidos.',
            () => {
                dadosIntervencao = [];
                dadosLicenca = [];
                atualizarTabelaIntervencao();
                atualizarTabelaLicenca();
                document.getElementById('modalIntervencao').classList.remove('active');
                document.body.classList.remove('modal-open');
            }
        );
    } else {
        document.getElementById('modalIntervencao').classList.remove('active');
        document.body.classList.remove('modal-open');
    }
}

// ===== MODAL DE INSERIR TEXTO (LOTAÇÃO) =====

function abrirModalInserirTexto() {
    document.getElementById('texto-intervencao').value = '';
    document.getElementById('modalInserirTexto').classList.add('active');
    document.body.classList.add('modal-open');
}

function fecharModalInserirTexto() {
    document.getElementById('modalInserirTexto').classList.remove('active');
    if (!document.getElementById('modalIntervencao').classList.contains('active')) {
        document.body.classList.remove('modal-open');
    }
}

function cancelarInserirTexto() {
    fecharModalInserirTexto();
}

function limparTextoIntervencao() {
    document.getElementById('texto-intervencao').value = '';
    document.getElementById('texto-intervencao').focus();
}

function limparIntervencao() {
    if (dadosIntervencao.length === 0) {
        mostrarAviso('Aviso', 'Não há dados na tabela para limpar.');
        return;
    }
    mostrarAviso(
        'Limpar Tabela',
        'Deseja realmente limpar todos os dados inseridos na tabela?',
        () => {
            dadosIntervencao = [];
            atualizarTabelaIntervencao();
        }
    );
}

// ===== MODAL DE INSERIR TEXTO (LICENÇA MÉDICA) =====

function abrirModalInserirLicenca() {
    if (!isProfessorCarreira()) {
        mostrarAviso('Atenção', 'Licenças médicas só podem ser inseridas para carreira de magistério.');
        return;
    }
    document.getElementById('texto-licenca').value = '';
    document.getElementById('modalInserirLicenca').classList.add('active');
    document.body.classList.add('modal-open');
}

function fecharModalInserirLicenca() {
    document.getElementById('modalInserirLicenca').classList.remove('active');
    if (!document.getElementById('modalIntervencao').classList.contains('active')) {
        document.body.classList.remove('modal-open');
    }
}

function cancelarInserirLicenca() {
    fecharModalInserirLicenca();
}

function limparTextaLicenca() {
    document.getElementById('texto-licenca').value = '';
    document.getElementById('texto-licenca').focus();
}

function limparLicenca() {
    if (dadosLicenca.length === 0) {
        mostrarAviso('Aviso', 'Não há dados na tabela para limpar.');
        return;
    }
    mostrarAviso(
        'Limpar Tabela',
        'Deseja realmente limpar todos os dados inseridos na tabela?',
        () => {
            dadosLicenca = [];
            atualizarTabelaLicenca();
        }
    );
}

function cancelarLicenca() {
    if (dadosLicenca.length > 0) {
        mostrarAviso(
            'Cancelar Licenças',
            'Deseja realmente cancelar? Os dados não aplicados serão perdidos.',
            () => {
                dadosLicenca = [];
                atualizarTabelaLicenca();
                document.getElementById('modalIntervencao').classList.remove('active');
                document.body.classList.remove('modal-open');
            }
        );
    } else {
        document.getElementById('modalIntervencao').classList.remove('active');
        document.body.classList.remove('modal-open');
    }
}

// ===== INTERCEPTOR DE COLAGEM (MANTÉM A FORMATAÇÃO DE TABELA) =====
function attachPasteHandler(elementId) {
    const el = document.getElementById(elementId);
    if (!el) return;
    el.addEventListener('paste', function (e) {
        const html = e.clipboardData.getData('text/html');
        if (!html) return;
        try {
            const parser = new DOMParser();
            const doc = parser.parseFromString(html, 'text/html');
            const table = doc.querySelector('table');
            if (table) {
                e.preventDefault();
                let textResult = '';
                const rows = table.querySelectorAll('tr');
                rows.forEach(row => {
                    const cells = row.querySelectorAll('td, th');
                    const rowData = [];
                    cells.forEach(cell => rowData.push(cell.innerText.trim()));
                    if (rowData.join('').trim() !== '') {
                        textResult += rowData.join('\t') + '\n';
                    }
                });
                const textarea = this;
                const startPos = textarea.selectionStart;
                const endPos = textarea.selectionEnd;
                textarea.value = textarea.value.substring(0, startPos) + textResult + textarea.value.substring(endPos);
            }
        } catch (err) {
            console.error('Erro ao processar colagem de tabela:', err);
        }
    });
}

attachPasteHandler('texto-intervencao');
attachPasteHandler('texto-licenca');

// ===== AUXILIAR: VERIFICA PALAVRAS DE PERÍODO EM ABERTO =====
function isPeriodoAberto(texto) {
    const regexAberto = /presente|momento|atualidade|hoje|curso|atualmente|vigente|data atual|atividade|atual/i;
    return regexAberto.test(texto);
}

// ===== PARSER DE TEXTO (REUTILIZÁVEL) =====
function parseTexto(texto, tipo) {
    let linhas = texto.split('\n').map(l => l.trim()).filter(l => l !== '');
    let novosDados = [];

    const regexDatas = /(\d{2}[\/\-\.]\d{2}[\/\-\.]\d{2,4})/g;
    const checkEspecial = (tipo === 'licenca') ? ehLicencaEspecial : ehMagisterio;

    for (let i = 0; i < linhas.length; i++) {
        const linha = linhas[i];
        const datasStr = linha.match(regexDatas);

        if (datasStr && datasStr.length > 0) {
            let dataIni = null;
            let dataFim = null;
            let nextLineUsed = false;

            dataIni = datasStr[0];

            if (datasStr.length >= 2) {
                dataFim = datasStr[datasStr.length - 1];
            } else {
                if (isPeriodoAberto(linha)) {
                    const hoje = new Date();
                    dataFim = `${String(hoje.getDate()).padStart(2, '0')}/${String(hoje.getMonth() + 1).padStart(2, '0')}/${hoje.getFullYear()}`;
                } else {
                    const proxLinha = linhas[i + 1] || '';
                    const proxDatas = proxLinha.match(regexDatas);
                    if (proxDatas && proxDatas.length > 0) {
                        dataFim = proxDatas[0];
                        nextLineUsed = true;
                    } else if (isPeriodoAberto(proxLinha)) {
                        const hoje = new Date();
                        dataFim = `${String(hoje.getDate()).padStart(2, '0')}/${String(hoje.getMonth() + 1).padStart(2, '0')}/${hoje.getFullYear()}`;
                        nextLineUsed = true;
                    }
                }
            }

            if (dataIni && dataFim) {
                const d1 = parseData(dataIni);
                const d2 = parseData(dataFim);
                let isErro = false;
                let dias = 0;

                if (d1 && d2) {
                    if (d1 > d2) {
                        isErro = true;
                    } else {
                        dias = calcularDias(dataIni, dataFim);
                    }
                }

                let exercicio = '';
                if (linha.includes('\t')) {
                    const cols = linha.split('\t');
                    const idxData = cols.findIndex(c => c.match(regexDatas));
                    if (idxData > 0) {
                        exercicio = cols[idxData - 1].trim();
                    }
                }
                if (!exercicio) {
                    const idxPrimeiraData = linha.indexOf(datasStr[0]);
                    if (idxPrimeiraData > 0) {
                        exercicio = linha.substring(0, idxPrimeiraData).trim();
                        exercicio = exercicio.replace(/\s+a$/i, '').replace(/\s+até$/i, '').replace(/\s+-$/i, '').trim();
                    }
                }
                if (!exercicio && i > 0) {
                    exercicio = linhas[i - 1].trim();
                }
                if (!exercicio) exercicio = 'Exercício Desconhecido';

                const isEspecial = checkEspecial(exercicio);

                novosDados.push({
                    exercicio, dataIni, dataFim, isEspecial, dias, isErro
                });

                if (nextLineUsed) {
                    i++;
                }
            }
        }
    }
    return novosDados;
}

// ===== CLASSIFICADORES =====

function ehMagisterio(exercicio) {
    const descNorm = String(exercicio || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
    const cfg = window.LOTACOES_KEYWORDS || { EXCLUSAO: [], INCLUSAO: [] };
    if ((cfg.EXCLUSAO || []).some(k => descNorm.includes(k.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()))) return false;
    if ((cfg.INCLUSAO || []).some(k => descNorm.includes(k.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()))) return true;
    return false;
}

function ehLicencaEspecial(exercicio) {
    const descNorm = String(exercicio || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
    const regex = /\b(?:ART\.?\s*|ARTIGO\s*(?:N\.?\s*)?|AT\.?\s*|A\.?\s*)134\b/i;
    return regex.test(descNorm);
}

// ===== PROCESSAR TEXTO (LOTAÇÃO) =====

function processarTextoIntervencao() {
    const texto = document.getElementById('texto-intervencao').value;
    if (!texto.trim()) {
        mostrarAviso('Aviso', 'O campo de texto está vazio. Cole os dados antes de prosseguir.');
        return;
    }

    const novosDados = parseTexto(texto, 'lotacao');
    if (novosDados.length === 0) {
        mostrarAviso('Erro de Formatação', 'Não foi possível identificar os períodos. Verifique as datas e tente novamente.');
        return;
    }

    dadosIntervencao = [...novosDados];
    dadosIntervencao.sort((a, b) => parseData(a.dataIni) - parseData(b.dataIni));
    dirtyIntervencao = true;

    fecharModalInserirTexto();
    atualizarTabelaIntervencao();
}

// ===== PROCESSAR TEXTO (LICENÇA MÉDICA) =====

function processarTextaLicenca() {
    const texto = document.getElementById('texto-licenca').value;
    if (!texto.trim()) {
        mostrarAviso('Aviso', 'O campo de texto está vazio. Cole os dados antes de prosseguir.');
        return;
    }

    const novosDados = parseTexto(texto, 'licenca');
    if (novosDados.length === 0) {
        mostrarAviso('Erro de Formatação', 'Não foi possível identificar os períodos. Verifique as datas e tente novamente.');
        return;
    }

    dadosLicenca = [...novosDados];
    dadosLicenca.sort((a, b) => parseData(a.dataIni) - parseData(b.dataIni));
    dirtyLicenca = true;

    fecharModalInserirLicenca();
    atualizarTabelaLicenca();
}

// ===== DATAS =====

function parseData(s) {
    if (!s) return new Date(0);
    if (isPeriodoAberto(s)) return new Date();
    const p = s.split(/[\/\-\.]/);
    if (p.length === 3) {
        let ano = parseInt(p[2], 10);
        if (p[2].length === 2) ano = ano > 50 ? ano + 1900 : ano + 2000;
        return new Date(ano, parseInt(p[1], 10) - 1, parseInt(p[0], 10));
    }
    return new Date(0);
}

function formatarDataVisual(s) {
    if (!s) return '';
    if (isPeriodoAberto(s)) {
        const hoje = new Date();
        return `${String(hoje.getDate()).padStart(2, '0')}/${String(hoje.getMonth() + 1).padStart(2, '0')}/${hoje.getFullYear()}`;
    }
    const p = s.split(/[\/\-\.]/);
    if (p.length === 3) {
        let ano = p[2];
        if (ano.length === 2) ano = parseInt(ano, 10) > 50 ? `19${ano}` : `20${ano}`;
        return `${p[0]}/${p[1]}/${ano}`;
    }
    return s;
}

function calcularDias(ini, fim) {
    const d1 = parseData(ini);
    const d2 = parseData(fim);
    if (isNaN(d1) || isNaN(d2)) return 0;
    const t1 = Date.UTC(d1.getFullYear(), d1.getMonth(), d1.getDate());
    const t2 = Date.UTC(d2.getFullYear(), d2.getMonth(), d2.getDate());
    const diff = Math.abs(t2 - t1);
    return Math.round(diff / (1000 * 60 * 60 * 24)) + 1;
}

function calcularDiasUnificados(listaOriginal) {
    if (!listaOriginal || listaOriginal.length === 0) return 0;
    const intervalos = listaOriginal.map(l => {
        const d1 = parseData(l.dataIni);
        const d2 = parseData(l.dataFim);
        return {
            inicio: Date.UTC(d1.getFullYear(), d1.getMonth(), d1.getDate()),
            fim: Date.UTC(d2.getFullYear(), d2.getMonth(), d2.getDate())
        };
    }).sort((a, b) => a.inicio - b.inicio);

    const unidos = [intervalos[0]];
    for (let i = 1; i < intervalos.length; i++) {
        const atual = intervalos[i];
        const ultimo = unidos[unidos.length - 1];
        if (atual.inicio <= ultimo.fim) ultimo.fim = Math.max(ultimo.fim, atual.fim);
        else unidos.push(atual);
    }

    let total = 0;
    for (const int of unidos) {
        const diff = Math.abs(int.fim - int.inicio);
        total += Math.round(diff / (1000 * 60 * 60 * 24)) + 1;
    }
    return total;
}

// ===== RENDERIZAÇÃO DA TABELA (LOTAÇÃO) =====

function atualizarTabelaIntervencao() {
    const tbody = document.getElementById('tbody-intervencao');
    const btnAplicar = document.getElementById('btnAplicarIntervencao');

    if (dadosIntervencao.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 20px; color: #64748b;">Nenhum dado inserido.</td></tr>';
        document.getElementById('total-geral-intervencao').textContent = '0 dias';
        document.getElementById('tempo-especial').textContent = '0';
        document.getElementById('tempo-nao-especial').textContent = '0';
        btnAplicar.disabled = true;
        return;
    }

    tbody.innerHTML = '';

    dadosIntervencao.forEach((item, index) => {
        const tr = document.createElement('tr');
        let isConcomitante = false;

        if (item.isErro) {
            tr.style.backgroundColor = '#fce4e4';
            tr.style.color = '#c0392b';
            tr.title = 'Erro: A data de fim é menor que a data de início. Corrija o texto.';
            tr.style.cursor = 'help';
        } else {
            dadosIntervencao.forEach((outro, idxOutro) => {
                if (index !== idxOutro && !outro.isErro) {
                    const d1Ini = parseData(item.dataIni).getTime();
                    const d1Fim = parseData(item.dataFim).getTime();
                    const d2Ini = parseData(outro.dataIni).getTime();
                    const d2Fim = parseData(outro.dataFim).getTime();
                    if (d1Ini <= d2Fim && d1Fim >= d2Ini) isConcomitante = true;
                }
            });
            if (isConcomitante) tr.title = 'Período concomitante detectado';
            tr.style.cursor = 'help';
        }

        const disabledAttr = (window.configUnlocked && window.configUnlocked.intervencao) ? '' : 'disabled';
        const checkedAttr = item.isEspecial ? 'checked' : '';
        const classeExercicio = (!item.isErro && isConcomitante) ? 'texto-concomitante' : '';

        tr.innerHTML = `
            <td style="text-align:center;">
                <input type="checkbox" class="check-intervencao" data-idx="${index}" ${checkedAttr} ${disabledAttr}>
            </td>
            <td class="${classeExercicio}">${item.exercicio}</td>
            <td>${formatarDataVisual(item.dataIni)}</td>
            <td>${formatarDataVisual(item.dataFim)}</td>
            <td style="text-align:right;">${item.isErro ? '<strong>Erro</strong>' : item.dias + ' dias'}</td>
        `;
        tbody.appendChild(tr);
    });

    document.querySelectorAll('.check-intervencao').forEach(chk => {
        chk.addEventListener('change', (e) => {
            const idx = parseInt(e.target.dataset.idx);
            dadosIntervencao[idx].isEspecial = e.target.checked;
            dirtyIntervencao = true;
            const tr = e.target.closest('tr');
            if (tr && !dadosIntervencao[idx].isErro) tr.style.background = '#ffe699';
            recalcularTotaisIntervencao();
            btnAplicar.disabled = !dirtyIntervencao || dadosIntervencao.length === 0;
        });
    });

    recalcularTotaisIntervencao();
    btnAplicar.disabled = !dirtyIntervencao || dadosIntervencao.length === 0;
}

function recalcularTotaisIntervencao() {
    const validos = dadosIntervencao.filter(i => !i.isErro);
    const especiais = validos.filter(i => i.isEspecial);

    const diasEspeciais = calcularDiasUnificados(especiais);
    const totalGeral = calcularDiasUnificados(validos);
    const diasNaoEspeciais = Math.max(0, totalGeral - diasEspeciais);

    document.getElementById('tempo-especial').textContent = diasEspeciais.toLocaleString('pt-BR');
    document.getElementById('tempo-nao-especial').textContent = diasNaoEspeciais.toLocaleString('pt-BR');
    document.getElementById('total-geral-intervencao').textContent = `${totalGeral} dias`;
}

// ===== RENDERIZAÇÃO DA TABELA (LICENÇA MÉDICA) =====

function atualizarTabelaLicenca() {
    const tbody = document.getElementById('tbody-licenca');
    const btnAplicar = document.getElementById('btnAplicarLicenca');

    if (dadosLicenca.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 20px; color: #64748b;">Nenhum dado inserido.</td></tr>';
        document.getElementById('tempo-licenca').textContent = '0';
        document.getElementById('total-geral-licenca').textContent = '0 dias';
        btnAplicar.disabled = true;
        return;
    }

    tbody.innerHTML = '';

    dadosLicenca.forEach((item, index) => {
        const tr = document.createElement('tr');
        let isConcomitante = false;

        if (item.isErro) {
            tr.style.backgroundColor = '#fce4e4';
            tr.style.color = '#c0392b';
            tr.title = 'Erro: A data de fim é menor que a data de início. Corrija o texto.';
            tr.style.cursor = 'help';
        } else {
            dadosLicenca.forEach((outro, idxOutro) => {
                if (index !== idxOutro && !outro.isErro) {
                    const d1Ini = parseData(item.dataIni).getTime();
                    const d1Fim = parseData(item.dataFim).getTime();
                    const d2Ini = parseData(outro.dataIni).getTime();
                    const d2Fim = parseData(outro.dataFim).getTime();
                    if (d1Ini <= d2Fim && d1Fim >= d2Ini) isConcomitante = true;
                }
            });
            if (isConcomitante) tr.title = 'Período concomitante detectado';
            tr.style.cursor = 'help';
        }

        const disabledAttr = (window.configUnlocked && window.configUnlocked.intervencao) ? '' : 'disabled';
        const checkedAttr = item.isEspecial ? 'checked' : '';
        // Destaque verde para Art. 134
        const classeExercicio = item.isEspecial ? 'destaque-licenca' : '';

        tr.innerHTML = `
            <td style="text-align:center;">
                <input type="checkbox" class="check-licenca" data-idx="${index}" ${checkedAttr} ${disabledAttr}>
            </td>
            <td class="${classeExercicio}">${item.exercicio}</td>
            <td>${formatarDataVisual(item.dataIni)}</td>
            <td>${formatarDataVisual(item.dataFim)}</td>
            <td style="text-align:right;">${item.isErro ? '<strong>Erro</strong>' : item.dias + ' dias'}</td>
        `;
        tbody.appendChild(tr);
    });

    document.querySelectorAll('.check-licenca').forEach(chk => {
        chk.addEventListener('change', (e) => {
            const idx = parseInt(e.target.dataset.idx);
            dadosLicenca[idx].isEspecial = e.target.checked;
            dirtyLicenca = true;
            const tr = e.target.closest('tr');
            if (tr && !dadosLicenca[idx].isErro) tr.style.background = '#ffe699';
            recalcularTotaisLicenca();
            btnAplicar.disabled = !dirtyLicenca || dadosLicenca.length === 0;
        });
    });

    recalcularTotaisLicenca();
    btnAplicar.disabled = !dirtyLicenca || dadosLicenca.length === 0;
}

function recalcularTotaisLicenca() {
    const validos = dadosLicenca.filter(i => !i.isErro);
    const especiais = validos.filter(i => i.isEspecial);

    document.getElementById('tempo-licenca').textContent = calcularDiasUnificados(especiais).toLocaleString('pt-BR');
    document.getElementById('total-geral-licenca').textContent = `${calcularDiasUnificados(validos)} dias`;
}

// ===== INTEGRAÇÃO COM O BACKEND =====

function aplicarIntervencao() {
    if (dadosIntervencao.some(i => i.isErro)) {
        mostrarAviso('Erro na Tabela', 'Existem linhas com datas inválidas (fundo vermelho). Corrija o texto colado antes de aplicar.');
        return;
    }
    if (dadosIntervencao.length === 0) return;

    const matricula = document.getElementById('pesquisa').value.trim();
    if (!matricula) {
        mostrarAviso('Erro', 'Não foi possível identificar a matrícula atual.');
        return;
    }

    const btn = document.getElementById('btnAplicarIntervencao');
    const originalText = btn.textContent;
    btn.textContent = 'Salvando...';
    btn.disabled = true;

    fetch('/api/salvar-intervencao', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matricula, intervencoes: dadosIntervencao })
    })
        .then(async resp => {
            const data = await resp.json();
            if (!resp.ok) throw new Error(data.erro || 'Erro ao salvar no servidor.');
            return data;
        })
        .then(data => {
            document.getElementById('modalIntervencao').classList.remove('active');
            document.body.classList.remove('modal-open');
            mostrarAviso('Sucesso', 'Intervenção salva com sucesso! A ficha será recalculada.', () => {
                dadosIntervencao = [];
                dirtyIntervencao = false;
                document.getElementById('btnBuscar').click();
            });
        })
        .catch(err => {
            mostrarAviso('Erro ao Salvar', err.message);
        })
        .finally(() => {
            btn.textContent = originalText;
            btn.disabled = false;
        });
}

function aplicarLicenca() {
    if (dadosLicenca.some(i => i.isErro)) {
        mostrarAviso('Erro na Tabela', 'Existem linhas com datas inválidas (fundo vermelho). Corrija o texto colado antes de aplicar.');
        return;
    }
    if (dadosLicenca.length === 0) return;

    const matricula = document.getElementById('pesquisa').value.trim();
    if (!matricula) {
        mostrarAviso('Erro', 'Não foi possível identificar a matrícula atual.');
        return;
    }

    const btn = document.getElementById('btnAplicarLicenca');
    const originalText = btn.textContent;
    btn.textContent = 'Salvando...';
    btn.disabled = true;

    fetch('/api/salvar-intervencao', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matricula, intervencoes: dadosLicenca, tipo: 'licenca_medica' })
    })
        .then(async resp => {
            const data = await resp.json();
            if (!resp.ok) throw new Error(data.erro || 'Erro ao salvar no servidor.');
            return data;
        })
        .then(data => {
            document.getElementById('modalIntervencao').classList.remove('active');
            document.body.classList.remove('modal-open');
            mostrarAviso('Sucesso', 'Licenças médicas salvas com sucesso! A ficha será recalculada.', () => {
                dadosLicenca = [];
                dirtyLicenca = false;
                document.getElementById('btnBuscar').click();
            });
        })
        .catch(err => {
            mostrarAviso('Erro ao Salvar', err.message);
        })
        .finally(() => {
            btn.textContent = originalText;
            btn.disabled = false;
        });
}