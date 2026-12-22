import { t } from '../../core/state/i18nStore.js';
import { limparErroCampo, sinalizarErroCampo } from '../../shared/forms/fieldErrors.js';
import { Icone } from '../../shared/react/Icone.js';
import { Opcoes, type OpcaoSelecionavel } from '../../shared/react/Opcoes.js';
import { ABAS, PROBLEMAS, TIPOS } from '../controle/constantes.js';
import { mapTipoApi } from '../controle/service.js';
import type { ProblemaDevolucao } from '../../types/index.js';

/** One unit that came back with a problem, as typed. */
export interface UnidadeComProblema { chave: number; equipamentoId: string; tipo: string; numero: string; problema: string; descricao: string }

/** With a single model coming back there is nothing to choose. */
export function novaUnidade(unidades: UnidadeComProblema[], modelos: OpcaoSelecionavel[]): UnidadeComProblema {
    return {
        chave: Math.max(0, ...unidades.map((u) => u.chave)) + 1,
        equipamentoId: modelos.length === 1 ? String(modelos[0].id) : '', tipo: 'quebrado', numero: '', problema: '', descricao: ''
    };
}

export function problemasParaEnvio(unidades: UnidadeComProblema[]): ProblemaDevolucao[] {
    return unidades.map(({ equipamentoId, tipo, numero, problema, descricao }) => ({
        equipamentoId: Number(equipamentoId), tipo: mapTipoApi(tipo), problema, descricao: descricao.trim() || '—',
        ...(numero.trim() ? { numero: numero.trim() } : {})
    }));
}

/** Points at the first field to fix. A model cannot have more units with a problem than units coming back. */
export function validarProblemas(unidades: UnidadeComProblema[], devolvidas: Map<string, number>): boolean {
    const usadas = new Map<string, number>();
    for (const { chave, equipamentoId, problema } of unidades) {
        const erro = (campo: string, texto: string): false => {
            const alvo = document.getElementById(`problema-${chave}-${campo}`);
            if (alvo) sinalizarErroCampo(alvo, texto);
            return false;
        };
        if (!equipamentoId) return erro('equipamento', t('controle.erro_modelo_obrigatorio'));
        usadas.set(equipamentoId, (usadas.get(equipamentoId) ?? 0) + 1);
        if (usadas.get(equipamentoId)! > (devolvidas.get(equipamentoId) ?? 0)) return erro('equipamento', t('backend.emprestimos.problema_excede_devolvido'));
        if (!problema) return erro('problema', t('controle.erro_problema_obrigatorio'));
    }
    return true;
}

interface Props {
    unidades: UnidadeComProblema[];
    modelos: OpcaoSelecionavel[];
    aoMudar: (unidades: UnidadeComProblema[]) => void;
}

export function ProblemasDevolucao({ unidades, modelos, aoMudar }: Props) {
    const mudar = (chave: number, parte: Partial<UnidadeComProblema>) => (e: { target: HTMLElement }): void => {
        limparErroCampo(e.target);
        aoMudar(unidades.map((u) => (u.chave === chave ? { ...u, ...parte } : u)));
    };
    return (
        <div className="devolucao-problemas">
            {unidades.map((u) => {
                const id = (campo: string): string => `problema-${u.chave}-${campo}`;
                return (
                    <fieldset key={u.chave} className="devolucao-problema">
                        <legend className="sr-only">{t('devolucao.unidade_com_problema')}</legend>
                        <div className="devolucao-problema-titulo">
                            <Icone nome="report" />
                            <span>{t('devolucao.unidade_com_problema')}</span>
                            <button type="button" className="item-emprestimo-remover" aria-label={`${t('devolucao.remover')}: ${t('devolucao.unidade_com_problema')}`} title={t('devolucao.remover')}
                                onClick={() => aoMudar(unidades.filter((outra) => outra.chave !== u.chave))}>
                                <Icone nome="close" />
                            </button>
                        </div>
                        <div className="form-row">
                            <div className="form-group">
                                <label htmlFor={id('equipamento')}>{t('shell.equipamento')}</label>
                                <select id={id('equipamento')} value={u.equipamentoId} onChange={(e) => mudar(u.chave, { equipamentoId: e.target.value })(e)}>
                                    <Opcoes placeholder={t('shell.selecionar_equipamento')} opcoes={modelos} />
                                </select>
                            </div>
                            <div className="form-group">
                                <label htmlFor={id('numero')}>{t('shell.numero')}</label>
                                <input type="text" id={id('numero')} maxLength={50} autoComplete="off" placeholder={t('shell.ex_nb_014')} value={u.numero}
                                    onChange={(e) => mudar(u.chave, { numero: e.target.value })(e)} />
                            </div>
                        </div>
                        <div className="form-row">
                            <div className="form-group">
                                <label htmlFor={id('tipo')}>{t('controle.tipo')}</label>
                                <select id={id('tipo')} value={u.tipo} onChange={(e) => mudar(u.chave, { tipo: e.target.value })(e)}>
                                    <Opcoes opcoes={OPCOES_TIPO()} />
                                </select>
                            </div>
                            <div className="form-group">
                                <label htmlFor={id('problema')}>{t('shell.problema')}</label>
                                <select id={id('problema')} value={u.problema} onChange={(e) => mudar(u.chave, { problema: e.target.value })(e)}>
                                    <Opcoes placeholder={t('controle.selecione_o_problema')} opcoes={Object.entries(PROBLEMAS).map(([valor, p]) => ({ id: valor, label: t(p.label) }))} />
                                </select>
                            </div>
                        </div>
                        <div className="form-group">
                            <label htmlFor={id('descricao')}>{t('shell.descricao')}</label>
                            <input type="text" id={id('descricao')} maxLength={2000} autoComplete="off" placeholder={t('shell.descreva_o_ocorrido')} value={u.descricao}
                                onChange={(e) => mudar(u.chave, { descricao: e.target.value })(e)} />
                        </div>
                    </fieldset>
                );
            })}
            <button type="button" className="btn btn-neutral btn-block" id="btn-devolucao-problema" disabled={!modelos.length} onClick={() => aoMudar([...unidades, novaUnidade(unidades, modelos)])}>
                <Icone nome="report" />
                {` ${t(unidades.length ? 'devolucao.outra_unidade_com_problema' : 'devolucao.registrar_problema')}`}
            </button>
        </div>
    );
}

/** The three open types, named as the tabs of the occurrences screen. */
export const OPCOES_TIPO = (): OpcaoSelecionavel[] => TIPOS.filter((tipo) => tipo !== 'resolvidos').map((tipo) => ({ id: tipo, label: t(ABAS[tipo].rotulo) }));
