// public/assets/scripts/intervencao-manual.js

let dadosIntervencao = [];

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

// ===== CONTROLE DE MODAIS =====

function abrirModalIntervencao() {
    document.getElementById('modalIntervencao').classList.add('active');
    document.body.classList.add('modal-open');

    const diasGap = (window.calculosGlobais && window.calculosGlobais.diasGapMag) ? window.calculosGlobais.diasGapMag : 0;
    const btnInserir = document.querySelector('button[onclick="abrirModalInserirTexto()"]');

    if (diasGap <= 0) {
        btnInserir.disabled = true;
        btnInserir.title = 'Este servidor não possui Lotações não contabilizadas para intervir.';

        const tbody = document.getElementById('tbody-intervencao');
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 20px; color: #dc2626; font-weight: 600;">Não há períodos não contabilizados (Gap) para este servidor.</td></tr>';

        document.getElementById('total-geral-intervencao').textContent = '0 dias';
        document.getElementById('tempo-especial').textContent = '0';
        document.getElementById('tempo-nao-especial').textContent = '0';
        document.getElementById('btnAplicarIntervencao').disabled = true;
    } else {
        btnInserir.disabled = false;
        btnInserir.title = '';
        atualizarTabelaIntervencao();
    }
}

function cancelarIntervencao() {
    if (dadosIntervencao.length > 0) {
        mostrarAviso(
            'Cancelar Intervenção',
            'Deseja realmente cancelar? Os dados não aplicados serão perdidos.',
            () => {
                dadosIntervencao = [];
                atualizarTabelaIntervencao();
                document.getElementById('modalIntervencao').classList.remove('active');
                document.body.classList.remove('modal-open');
            }
        );
    } else {
        document.getElementById('modalIntervencao').classList.remove('active');
        document.body.classList.remove('modal-open');
    }
}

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

// ===== INTERCEPTOR DE COLAGEM (MANTÉM A FORMATAÇÃO DE TABELA) =====
document.getElementById('texto-intervencao').addEventListener('paste', function (e) {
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

// ===== AUXILIAR: VERIFICA PALAVRAS DE PERÍODO EM ABERTO =====
function isPeriodoAberto(texto) {
    const regexAberto = /presente|momento|atualidade|hoje|curso|atualmente|vigente|data atual|atividade|atual/i;
    return regexAberto.test(texto);
}

// ===== PARSER DE TEXTO =====

function processarTextoIntervencao() {
    const texto = document.getElementById('texto-intervencao').value;
    if (!texto.trim()) {
        mostrarAviso('Aviso', 'O campo de texto está vazio. Cole os dados antes de prosseguir.');
        return;
    }

    let linhas = texto.split('\n').map(l => l.trim()).filter(l => l !== '');
    let novosDados = [];

    const regexDatas = /(\d{2}[\/\-\.]\d{2}[\/\-\.]\d{2,4})/g;

    for (let i = 0; i < linhas.length; i++) {
        const linha = linhas[i];
        const datasStr = linha.match(regexDatas);

        if (datasStr && datasStr.length > 0) {
            let dataIni = null;
            let dataFim = null;
            let nextLineUsed = false;

            dataIni = datasStr[0];

            if (datasStr.length >= 2) {
                // Duas ou mais datas na mesma linha
                dataFim = datasStr[datasStr.length - 1];
            } else {
                // Apenas uma data na linha
                if (isPeriodoAberto(linha)) {
                    const hoje = new Date();
                    dataFim = `${String(hoje.getDate()).padStart(2, '0')}/${String(hoje.getMonth() + 1).padStart(2, '0')}/${hoje.getFullYear()}`;
                } else {
                    // Olha para a próxima linha para ver se tem a data de fim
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

                // --- EXTRAÇÃO DO EXERCÍCIO ---
                let exercicio = '';

                // 1. Tabulação (Excel)
                if (linha.includes('\t')) {
                    const cols = linha.split('\t');
                    const idxData = cols.findIndex(c => c.match(regexDatas));
                    if (idxData > 0) {
                        exercicio = cols[idxData - 1].trim();
                    }
                }

                // 2. Texto antes da data na mesma linha
                if (!exercicio) {
                    const idxPrimeiraData = linha.indexOf(datasStr[0]);
                    if (idxPrimeiraData > 0) {
                        exercicio = linha.substring(0, idxPrimeiraData).trim();
                        exercicio = exercicio.replace(/\s+a$/i, '').replace(/\s+até$/i, '').replace(/\s+-$/i, '').trim();
                    }
                }

                // 3. Linha de cima
                if (!exercicio && i > 0) {
                    exercicio = linhas[i - 1].trim();
                }

                if (!exercicio) exercicio = 'Exercício Desconhecido';
                // -----------------------------------------

                const isEspecial = ehMagisterio(exercicio);

                novosDados.push({
                    exercicio,
                    dataIni,
                    dataFim,
                    isEspecial,
                    dias,
                    isErro
                });

                // Se usamos a próxima linha como dataFim, pulamos ela no loop
                if (nextLineUsed) {
                    i++;
                }
            }
        }
    }

    if (novosDados.length === 0) {
        mostrarAviso('Erro de Formatação', 'Não foi possível identificar os períodos. Verifique as datas e tente novamente.');
        return;
    }

    dadosIntervencao = [...novosDados];
    dadosIntervencao.sort((a, b) => parseData(a.dataIni) - parseData(b.dataIni));

    fecharModalInserirTexto();
    atualizarTabelaIntervencao();
}

function ehMagisterio(exercicio) {
    const descNorm = String(exercicio || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
    const cfg = window.LOTACOES_KEYWORDS || { EXCLUSAO: [], INCLUSAO: [] };

    if ((cfg.EXCLUSAO || []).some(k => descNorm.includes(k.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()))) {
        return false;
    }
    if ((cfg.INCLUSAO || []).some(k => descNorm.includes(k.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()))) {
        return true;
    }
    return false;
}

// ==== CORREÇÃO DAS DATAS ====
function parseData(s) {
    if (!s) return new Date(0);
    if (isPeriodoAberto(s)) {
        return new Date();
    }

    const p = s.split(/[\/\-\.]/);
    if (p.length === 3) {
        let ano = parseInt(p[2], 10);
        if (p[2].length === 2) {
            ano = ano > 50 ? ano + 1900 : ano + 2000;
        }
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
        if (ano.length === 2) {
            ano = parseInt(ano, 10) > 50 ? `19${ano}` : `20${ano}`;
        }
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

// ===== LÓGICA DE UNIÃO DE INTERVALOS (TIMESTAMPS) =====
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
        if (atual.inicio <= ultimo.fim) {
            ultimo.fim = Math.max(ultimo.fim, atual.fim);
        } else {
            unidos.push(atual);
        }
    }

    let total = 0;
    for (const int of unidos) {
        const diff = Math.abs(int.fim - int.inicio);
        total += Math.round(diff / (1000 * 60 * 60 * 24)) + 1;
    }
    return total;
}

// ===== RENDERIZAÇÃO DA TABELA =====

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
        } else {
            dadosIntervencao.forEach((outro, idxOutro) => {
                if (index !== idxOutro && !outro.isErro) {
                    const d1Ini = parseData(item.dataIni).getTime();
                    const d1Fim = parseData(item.dataFim).getTime();
                    const d2Ini = parseData(outro.dataIni).getTime();
                    const d2Fim = parseData(outro.dataFim).getTime();
                    if (d1Ini <= d2Fim && d1Fim >= d2Ini) {
                        isConcomitante = true;
                    }
                }
            });
            if (isConcomitante) {
                tr.title = 'Período concomitante detectado';
            }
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

            const tr = e.target.closest('tr');
            if (tr && !dadosIntervencao[idx].isErro) tr.style.background = '#ffe699';

            recalcularTotaisIntervencao();
        });
    });

    recalcularTotaisIntervencao();
    btnAplicar.disabled = false;
}

function recalcularTotaisIntervencao() {
    const validos = dadosIntervencao.filter(i => !i.isErro);

    const especiais = validos.filter(i => i.isEspecial);
    const naoEspeciais = validos.filter(i => !i.isEspecial);

    const diasEspeciais = calcularDiasUnificados(especiais);
    const diasNaoEspeciais = calcularDiasUnificados(naoEspeciais);
    const totalGeral = calcularDiasUnificados(validos);

    document.getElementById('tempo-especial').textContent = diasEspeciais.toLocaleString('pt-BR');
    document.getElementById('tempo-nao-especial').textContent = diasNaoEspeciais.toLocaleString('pt-BR');
    document.getElementById('total-geral-intervencao').textContent = `${totalGeral} dias`;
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
    
    // Trava o botão enquanto salva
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
        // Fecha o modal e mostra o aviso
        document.getElementById('modalIntervencao').classList.remove('active');
        document.body.classList.remove('modal-open');

        mostrarAviso('Sucesso', 'Intervenção salva com sucesso! A ficha será recalculada.', () => {
            dadosIntervencao = [];
            document.getElementById('btnBuscar').click(); // Recarrega a tela
        });
    })
    .catch(err => {
        mostrarAviso('Erro ao Salvar', err.message);
    })
    .finally(() => {
        // A MÁGICA ACONTECE AQUI: Independente de erro ou sucesso, o botão volta ao normal!
        btn.textContent = originalText;
        btn.disabled = false;
    });
}