import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { bloquearSeConvidado } from '../../core/auth/guestGate.js';
import { isProfessor } from '../../core/auth/permissions.js';
import { t } from '../../core/state/i18nStore.js';
import { getOcorrencias } from '../../core/state/ocorrenciasStore.js';
import { showToast } from '../../core/ui/index.js';
import { formatarErroEstoque } from '../../core/utils/erroEstoque.js';
import { Botao } from '../../shared/react/Botao.js';
import { Icone } from '../../shared/react/Icone.js';
import { Modal, ModalCabecalho } from '../../shared/react/Modal.js';
import { Opcoes } from '../../shared/react/Opcoes.js';
import { avisarAgendamentosAfetados } from './agendamentosAfetados.js';
import { OPCOES_TIPO } from '../devolucao/ProblemasDevolucao.js';
import { ABAS, PROBLEMAS, type Tipo } from './constantes.js';
import { escolherCategoria, escolherModelo, type Formulario } from './formulario.js';
import { adicionarRegistro, editarRegistro, listarCategoriasDisponiveis, listarEquipamentosPorCategoria, numerosConhecidos } from './service.js';
import { limparErroCampo, limparErrosModal, validarModal } from './validacao.js';
import type { AgendamentoAfetado, ControleRegistroDados } from '../../types/index.js';

const ID = 'modal-controle-novo';

// There is no header for "resolvidos": resolved records are neither created nor edited.
const CABECALHO: Partial<Record<Tipo, { titulo: string; subtitulo: string; tom: 'info' | 'warning' | 'error' }>> = {
    observacao: { titulo: 'controle.titulo_nova_observacao', subtitulo: 'controle.subtitulo_observacao', tom: 'info' },
    manutencao: { titulo: 'controle.titulo_nova_manutencao', subtitulo: 'controle.subtitulo_manutencao', tom: 'warning' },
    quebrado: { titulo: 'controle.titulo_registrar_quebra', subtitulo: 'controle.subtitulo_quebrado', tom: 'error' }
};

export function RegistroModal({ valor, aoMudar }: { valor: Formulario; aoMudar: Dispatch<SetStateAction<Formulario>> }) {
    const [salvando, setSalvando] = useState(false);
    const categoria = useRef<HTMLSelectElement>(null);
    const modelo = useRef<HTMLSelectElement>(null);
    const numero = useRef<HTMLInputElement>(null);
    const problema = useRef<HTMLSelectElement>(null);
    const campos = () => [categoria.current!, modelo.current!, numero.current!, problema.current!];

    // Runs after the dialog took the focus.
    useEffect(() => {
        limparErrosModal(campos());
    }, [valor.pedido]);

    const cabecalho = (valor.tipo && CABECALHO[valor.tipo]) || { titulo: 'shell.novo_registro', subtitulo: 'controle.subtitulo_observacao', tom: 'info' as const };
    const modelos = listarEquipamentosPorCategoria(valor.categoria || null);
    // A teacher never puts a unit back on the shelf (the API refuses): that is resolving, left to the staff.
    const foraDaPrateleira = !!valor.idEditando && getOcorrencias().some((o) => o.id === Number(valor.idEditando) && o.tipo !== 'observacao');
    const tipos = OPCOES_TIPO().filter(({ id }) => id !== 'observacao' || !(isProfessor() && foraDaPrateleira));
    const fechar = (): void => aoMudar((f) => ({ ...f, aberto: false }));
    const mudar = (parte: Partial<Formulario>): void => aoMudar((f) => ({ ...f, ...parte }));

    const salvar = async (): Promise<void> => {
        if (salvando || bloquearSeConvidado() || !valor.tipo) return;
        if (!validarModal(campos())) return;

        const dados: ControleRegistroDados = {
            categoria: valor.categoria,
            modelo: modelos.find((eq) => String(eq.id) === valor.modelo)?.modelo ?? '',
            equipamentoId: valor.modelo,
            numero: valor.numero,
            problema: valor.problema,
            descricao: valor.descricao || '—'
        };

        setSalvando(true);
        let afetados: AgendamentoAfetado[] = [];
        try {
            if (valor.idEditando) {
                afetados = await editarRegistro(valor.idEditando, valor.tipo, dados);
                showToast('Registro atualizado com sucesso', 'success');
            } else {
                afetados = (await adicionarRegistro(valor.tipo, dados)) ?? [];
                showToast('Registro criado com sucesso', 'success');
            }
        } catch (erro) {
            showToast(formatarErroEstoque(erro, 'feedback.erro_salvar_registro'), 'error');
            return;
        } finally {
            setSalvando(false);
        }

        fechar();
        await avisarAgendamentosAfetados(afetados);
    };

    return (
        <Modal id={ID} aberto={valor.aberto} aoFechar={fechar}>
            <ModalCabecalho modalId={ID} titulo={t(valor.idEditando ? 'controle.editar_registro' : cabecalho.titulo)} subtitulo={t(cabecalho.subtitulo)}
                icone={ABAS[valor.tipo ?? 'observacao'].icone} tom={cabecalho.tom} aoFechar={fechar} />
            <div className="modal-body">
                <div className="form-row">
                    <div className="form-group">
                        <label htmlFor="controle-modal-categoria">{t('dashboard.categoria')}</label>{' '}
                        <select id="controle-modal-categoria" name="controle-modal-categoria" required ref={categoria} disabled={!!valor.idEditando} value={valor.categoria}
                            onChange={(e) => { limparErroCampo(e.target); aoMudar((f) => escolherCategoria(f, e.target.value)); }}>
                            <Opcoes placeholder={t('shell.selecionar_categoria')} opcoes={listarCategoriasDisponiveis().map((c) => ({ id: c, label: c }))} />
                        </select>
                    </div>
                    <div className="form-group">
                        <label htmlFor="controle-modal-modelo">{t('shell.modelo')}</label>{' '}
                        <select id="controle-modal-modelo" name="controle-modal-modelo" required ref={modelo} disabled={!!valor.idEditando} value={valor.modelo}
                            onChange={(e) => { limparErroCampo(e.target); aoMudar((f) => escolherModelo(f, e.target.value)); }}>
                            <Opcoes placeholder={t('shell.selecionar_modelo')} opcoes={modelos.map((eq) => ({ id: eq.id, label: eq.modelo }))} />
                        </select>
                    </div>
                </div>
                {valor.idEditando && (
                    <div className="form-row">
                        <div className="form-group">
                            <label htmlFor="controle-modal-tipo">{t('controle.tipo')}</label>{' '}
                            <select id="controle-modal-tipo" name="controle-modal-tipo" value={valor.tipo ?? ''} onChange={(e) => mudar({ tipo: e.target.value as Tipo })}>
                                <Opcoes opcoes={tipos} />
                            </select>
                        </div>
                    </div>
                )}
                <div className="form-row">
                    <div className="form-group">
                        <label htmlFor="controle-modal-numero">{t('shell.numero')}</label>{' '}
                        <input type="text" id="controle-modal-numero" name="controle-modal-numero" autoComplete="off" placeholder={t('shell.ex_nb_014')}
                            maxLength={50} list="controle-numeros-sugeridos" required ref={numero} value={valor.numero}
                            onChange={(e) => { limparErroCampo(e.target); mudar({ numero: e.target.value }); }} />
                        <datalist id="controle-numeros-sugeridos">
                            {valor.sugestoesDe && numerosConhecidos(valor.sugestoesDe).map((n) => <option key={n} value={n} />)}
                        </datalist>
                    </div>
                    <div className="form-group">
                        <label htmlFor="controle-modal-problema">{t('shell.problema')}</label>{' '}
                        <select id="controle-modal-problema" name="controle-modal-problema" required ref={problema} value={valor.problema}
                            onChange={(e) => { limparErroCampo(e.target); mudar({ problema: e.target.value }); }}>
                            <Opcoes placeholder={t('shell.selecionar_tipo_de_problema')} opcoes={Object.entries(PROBLEMAS).map(([id, p]) => ({ id, label: t(p.label) }))} />
                        </select>
                    </div>
                </div>
                <div className="form-row">
                    <div className="form-group">
                        <label htmlFor="controle-modal-descricao">{t('shell.descricao')}</label>{' '}
                        <textarea id="controle-modal-descricao" name="controle-modal-descricao" rows={3} maxLength={2000} placeholder={t('shell.descreva_o_ocorrido')}
                            value={valor.descricao} onChange={(e) => mudar({ descricao: e.target.value })} />
                    </div>
                </div>
                {/* Never shown (resolved records are not edited); it stays because the row above is spaced as not being the last. */}
                <div className="form-row is-hidden" id="controle-modal-medidas-row">
                    <div className="form-group">
                        <label htmlFor="controle-modal-medidas">{t('shell.medidas_tomadas')}</label>{' '}
                        <textarea id="controle-modal-medidas" name="controle-modal-medidas" rows={3} maxLength={2000} placeholder={t('shell.descreva_a_resolucao_aplicada')} />
                    </div>
                </div>
            </div>
            <div className="modal-footer">
                <button className="btn btn-neutral" id="controle-modal-cancelar" type="button" onClick={fechar}>{t('shell.cancelar')}</button>{' '}
                <Botao className="btn btn-success" id="controle-modal-salvar" data-requires-auth="" carregando={salvando} onClick={() => { void salvar(); }}>
                    <Icone nome="save" />{` ${t('shell.salvar')}`}
                </Botao>
            </div>
        </Modal>
    );
}
