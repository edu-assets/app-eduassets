import { getUsuario, subscribe } from '../../core/state/authStore.js';
import { subscribe as subscribeI18n } from '../../core/state/i18nStore.js';
import { renderPerfil } from './render.js';
import { calcularAtividade, renderRecentes } from './atividade.js';
import { getLoansAtivos, subscribe as subscribeLoans } from '../../core/state/loanStore.js';
import { getOcorrencias, subscribe as subscribeOcorrencias } from '../../core/state/ocorrenciasStore.js';
import type { PerfilEls } from './render.js';

export function initPerfil(): void {
    const painel = document.getElementById('panel-conta');
    if (!painel) return;

    const els: PerfilEls = {
        nomeEl: document.getElementById('perfil-nome'),
        emailEl: document.getElementById('perfil-email'),
        nivelEl: document.getElementById('perfil-nivel'),
        avatarEl: document.getElementById('conta-avatar'),
        papelEl: document.getElementById('conta-papel')
    };

    renderPerfil(els, getUsuario());
    subscribe(({ usuario }) => renderPerfil(els, usuario));
    subscribeI18n(() => renderPerfil(els, getUsuario()));

    // "Sua atividade": recomputed whenever loans, records, the user or the language change.
    const nEmprestimos = document.getElementById('conta-n-emprestimos');
    const nOcorrencias = document.getElementById('conta-n-ocorrencias');
    const nResolvidas = document.getElementById('conta-n-resolvidas');
    const recentes = document.getElementById('conta-recentes');
    const atualizarAtividade = (): void => {
        const atividade = calcularAtividade(getUsuario(), getLoansAtivos(), getOcorrencias());
        if (nEmprestimos) nEmprestimos.textContent = atividade ? String(atividade.emprestimosAbertos.length) : '—';
        if (nOcorrencias) nOcorrencias.textContent = atividade ? String(atividade.ocorrenciasAbertas) : '—';
        if (nResolvidas) nResolvidas.textContent = atividade ? String(atividade.ocorrenciasResolvidas) : '—';
        if (recentes) recentes.innerHTML = atividade ? renderRecentes(atividade.emprestimosAbertos) : '';
    };
    atualizarAtividade();
    subscribe(atualizarAtividade);
    subscribeI18n(atualizarAtividade);
    subscribeLoans(atualizarAtividade);
    subscribeOcorrencias(atualizarAtividade);
}