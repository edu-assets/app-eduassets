import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { bloquearSeNaoAdmin } from '../../core/auth/guestGate.js';
import { getUsuario } from '../../core/state/authStore.js';
import { carregarEquipamentos } from '../../core/state/equipamentoStore.js';
import { t, traduzirErro } from '../../core/state/i18nStore.js';
import { carregarResponsaveis } from '../../core/state/responsavelStore.js';
import { aoTrocarSessao } from '../../core/state/sessionChange.js';
import { confirmarExclusao, showToast } from '../../core/ui/index.js';
import { cx } from '../../shared/react/classes.js';
import { teclasDasAbas, propsAba } from '../../shared/react/abas.js';
import { useAoAbrirPainel, useIdioma } from '../../shared/react/hooks.js';
import { Icone } from '../../shared/react/Icone.js';
import { Atividade } from './Atividade.js';
import { FormCategoria, FormEquipamento, FormNovo, FormResponsavel, FormUsuario, type CampoComOpcoes, type ContextoEdicao } from './FormCadastro.js';
import { Horarios } from './Horarios.js';
import { Registros, type Acoes } from './Linhas.js';
import { ListaProfessores } from './ListaProfessores.js';
import { cargoVisivel } from './logic.js';
import { CartaoRfid, type EstadoRfid, type OperacaoRfid } from './ModalRfid.js';
import { RedefinirSenha } from './ModalSenha.js';
import {
    atualizarCategoria, atualizarResponsavel, atualizarUsuario, carregarOpcoesCampo, criarRegistro, editarEquipamento, gerarCartaoRfid,
    getConfig, listarRegistros, redefinirSenhaUsuario, reenviarConvite, revogarCartaoRfid, textoEquipamento, type TipoCadastro,
} from './service.js';
import { ehMobile, manterCampoVisivel, sincronizarViewport } from './sheet.js';
import type { Categoria, Equipamento, Responsavel, Usuario } from '../../types/index.js';

type Aba = TipoCadastro | 'horarios' | 'atividade';
/** Tabs with a view of their own instead of the list of records. */
const semLista = (aba: Aba): aba is 'horarios' | 'atividade' => aba === 'horarios' || aba === 'atividade';

const ABAS: Array<{ tipo: Aba; icone: string; rotulo: string }> = [
    { tipo: 'equipamentos', icone: 'devices', rotulo: 'exportar.equipamentos' },
    { tipo: 'responsaveis', icone: 'badge', rotulo: 'shell.responsaveis' },
    { tipo: 'usuarios', icone: 'group', rotulo: 'shell.usuarios' },
    { tipo: 'categorias', icone: 'category', rotulo: 'shell.categorias' },
    { tipo: 'horarios', icone: 'schedule', rotulo: 'grade.titulo' },
    { tipo: 'atividade', icone: 'history', rotulo: 'atividade.titulo' },
];

/** Header and create fields: of the last tab whose form options loaded. */
interface Vista {
    tipo: TipoCadastro;
    campos: CampoComOpcoes[];
}

interface Lista {
    status: 'carregando' | 'erro' | 'ok';
    tipo: TipoCadastro;
    itens: unknown[];
    /** Each load remounts the rows. */
    versao: number;
}

/** The view that replaces the list inside the sheet. */
type Detalhe = {
    /** Control that opened it (inside the sheet), focused again on the way back. */
    gatilho: string;
    focar: string | null;
} & (
    | { tipo: 'novo'; vista: Vista }
    | { tipo: 'lista' }
    | { tipo: 'usuario' | 'senha' | 'rfid'; usuario: Usuario }
    | { tipo: 'equipamento'; equipamento: Equipamento }
    | { tipo: 'categoria'; categoria: Categoria }
    | { tipo: 'responsavel'; responsavel: Responsavel }
);

function titulos(d: Detalhe): [string, string] {
    switch (d.tipo) {
        case 'novo': {
            const config = getConfig(d.vista.tipo)!;
            return [t(config.novo), t(config.descricao)];
        }
        case 'lista': return [t('cadastros.lista_titulo'), t('cadastros.lista_subtitulo')];
        case 'usuario': return [t('cadastros.editar_usuario'), d.usuario.nome];
        case 'equipamento': return [t('cadastros.editar_equipamento'), textoEquipamento(d.equipamento)];
        case 'categoria': return [t('cadastros.editar_categoria'), d.categoria.nome];
        case 'responsavel': return [t('cadastros.editar_responsavel'), [d.responsavel.nome, cargoVisivel(d.responsavel)].filter(Boolean).join(' — ')];
        case 'senha': return [t('cadastros.redefinir_senha'), t('cadastros.reset_senha_subtitulo')];
        case 'rfid': return [t('shell.cartao_rfid'), t('shell.vincule_um_cartao_fisico_para_login_rapi')];
    }
}

export function CadastrosPainel() {
    useIdioma();
    const [aba, setAba] = useState<Aba>('equipamentos');
    const [vista, setVista] = useState<Vista | null>(null);
    const [lista, setLista] = useState<Lista | null>(null);
    const [busca, setBusca] = useState('');
    const [detalhe, setDetalhe] = useState<Detalhe | null>(null);
    /** Counts the openings: a new form each time. */
    const [aberturas, setAberturas] = useState(0);
    /** Each visit to Horários or Atividade reads the newest data. */
    const [visitas, setVisitas] = useState(0);
    const [menuAberto, setMenuAberto] = useState<number | null>(null);
    const [carregando, setCarregando] = useState<string[]>([]);
    const [criando, setCriando] = useState(false);
    const [redefinindo, setRedefinindo] = useState(false);
    const [estadoRfid, setEstadoRfid] = useState<EstadoRfid>('vazio');
    const [rfidOcupado, setRfidOcupado] = useState<OperacaoRfid[]>([]);

    const overlay = useRef<HTMLDivElement>(null);
    const caixa = useRef<HTMLDivElement>(null);
    const campoBusca = useRef<HTMLInputElement>(null);
    /** Tab whose data is wanted; null until the screen is opened (and again for a new session). */
    const tipoAtual = useRef<TipoCadastro | null>(null);
    const detalheAtual = useRef<Detalhe | null>(null);
    const scrollLista = useRef(0);
    const gatilho = useRef<string | null>(null);
    const abertoAgora = useRef(false);
    const emAndamento = useRef(new Set<string>());

    const unico = async (chave: string, fn: () => Promise<void>): Promise<void> => {
        if (emAndamento.current.has(chave)) return;
        emAndamento.current.add(chave);
        try {
            await fn();
        } finally {
            emAndamento.current.delete(chave);
        }
    };

    /* ===== Sheet: the detail view replaces the list; the page scrolls, not the box ===== */

    const rolagem = (): HTMLElement => caixa.current!.closest<HTMLElement>('.main-content') ?? caixa.current!;

    const abrirDetalhe = (novo: Detalhe): void => {
        const pagina = rolagem();
        if (!detalheAtual.current) {
            scrollLista.current = pagina.scrollTop;
            gatilho.current = novo.gatilho;
        }
        detalheAtual.current = novo;
        flushSync(() => { setDetalhe(novo); setAberturas((n) => n + 1); });
        const box = caixa.current!;
        if (pagina !== box) {
            // Sticky header/footer stop at the page's padding edge: let them reach the visible edge.
            const estilo = getComputedStyle(pagina);
            box.style.setProperty('--rolagem-pad-t', estilo.paddingTop);
            box.style.setProperty('--rolagem-pad-b', estilo.paddingBottom);
        }
        pagina.scrollTop = 0;
        const alvo = (novo.focar ? box.querySelector<HTMLElement>(`.cadastro-detalhe ${novo.focar}`) : null)
            ?? box.querySelector<HTMLElement>('.cadastro-detalhe-titulo');
        alvo?.focus({ preventScroll: true });
    };

    const voltar = (restaurarFoco = true): void => {
        if (!detalheAtual.current) return;
        detalheAtual.current = null;
        flushSync(() => setDetalhe(null));
        rolagem().scrollTop = scrollLista.current;
        if (restaurarFoco) {
            const box = caixa.current!;
            const alvo = gatilho.current ? box.querySelector<HTMLElement>(gatilho.current) : null;
            (alvo ?? box.querySelector<HTMLElement>('#cadastro-modal-busca') ?? box).focus({ preventScroll: true });
        }
        gatilho.current = null;
    };

    useEffect(() => {
        const vv = window.visualViewport;
        const sincronizar = (): void => sincronizarViewport(overlay.current!);
        vv?.addEventListener('resize', sincronizar);
        vv?.addEventListener('scroll', sincronizar);
        return () => {
            vv?.removeEventListener('resize', sincronizar);
            vv?.removeEventListener('scroll', sincronizar);
        };
    }, []);

    /* ===== Loading ===== */

    /** `silencioso`: refresh after a change, without "Carregando...", so the list keeps its height and scroll. */
    const recarregar = async (silencioso = false): Promise<void> => {
        const tipo = tipoAtual.current;
        if (!tipo) return;
        if (!silencioso) setLista((l) => ({ status: 'carregando', tipo, itens: [], versao: l?.versao ?? 0 }));
        try {
            const itens = await listarRegistros(tipo);
            // The user switched to another cadastro while this request was in flight: discard the stale response.
            if (tipoAtual.current !== tipo) return;
            setMenuAberto(null);
            setLista((l) => ({ status: 'ok', tipo, itens, versao: (l?.versao ?? 0) + 1 }));
        } catch (erro) {
            if (tipoAtual.current !== tipo) return;
            setLista((l) => ({ status: 'erro', tipo, itens: l?.tipo === tipo ? l.itens : [], versao: l?.versao ?? 0 }));
            showToast(traduzirErro(erro, 'cadastros.erro_carregar_registros'), 'error');
        }
    };

    const abrirCadastro = async (tipo: TipoCadastro): Promise<void> => {
        tipoAtual.current = tipo;
        voltar(false);
        setBusca('');
        let campos: CampoComOpcoes[];
        try {
            campos = await Promise.all(getConfig(tipo)!.campos.map(async (campo) => ({ campo, opcoes: await carregarOpcoesCampo(campo) })));
        } catch {
            showToast(t('feedback.erro_carregar_formulario'), 'error');
            return;
        }
        setVista({ tipo, campos });
        await recarregar();
    };

    const abrirAba = (tipo: Aba): void => {
        if (bloquearSeNaoAdmin(t('feedback.cadastros_so_admin'))) return;
        setAba(tipo);
        // The router clicks the tab and then announces the panel in the same task: load once.
        abertoAgora.current = true;
        setTimeout(() => { abertoAgora.current = false; });
        if (semLista(tipo)) {
            tipoAtual.current = null;
            voltar(false);
            setVisitas((n) => n + 1);
        } else void abrirCadastro(tipo);
    };

    // Entering the screen loads the active tab the first time and refreshes it afterwards.
    useAoAbrirPainel('panel-cadastros', () => {
        if (abertoAgora.current) return;
        if (!tipoAtual.current || semLista(aba)) abrirAba(aba);
        else if (!detalheAtual.current) void recarregar(true);
    });

    useEffect(() => aoTrocarSessao(() => {
        setBusca('');
        tipoAtual.current = null;
    }), []);

    /* ===== Actions ===== */

    /** Back to the list after a change; the RFID panel and the list show it at once. */
    const atualizarUsuarioNaLista = (usuario: Usuario): void => {
        setLista((l) => (l?.tipo === 'usuarios'
            ? { ...l, itens: (l.itens as Usuario[]).map((u) => (u.id === usuario.id ? usuario : u)) }
            : l));
    };

    const avisarConvite = (enviado: boolean, login: string): void =>
        showToast(t(enviado ? 'feedback.convite_enviado' : 'feedback.convite_nao_enviado').replace('{email}', () => login), enviado ? 'success' : 'warning');

    const criar = (tipo: TipoCadastro, valores: Record<string, string>): Promise<void> => unico('criar-registro', async () => {
        setCriando(true);
        try {
            const criado = await criarRegistro(tipo, valores);
            if (tipo === 'equipamentos' || tipo === 'categorias') await carregarEquipamentos();
            if (tipo === 'responsaveis') await carregarResponsaveis();
            const convidado = tipo === 'usuarios' ? criado as Usuario : null;
            if (convidado?.convitePendente) avisarConvite(convidado.conviteEnviado === true, convidado.login);
            else showToast(t('feedback.registro_criado'), 'success');
            // Back to the list, which now includes the new record.
            voltar();
            await recarregar(true);
        } catch (erro) {
            showToast(traduzirErro(erro, 'feedback.erro_salvar_registro'), 'error');
        } finally {
            setCriando(false);
        }
    });

    interface Alternancia {
        chave: string;
        ativar: boolean;
        confirmacao: Parameters<typeof confirmarExclusao>[0];
        executar(): Promise<unknown>;
        sucesso: string;
        nome: string;
        erroPadrao: string;
        /** After the success message. */
        depois?(): void;
    }

    /** Deactivate/reactivate: records are never deleted (the API enforces the rules and says why it refuses). */
    const alternar = ({ chave, ativar, confirmacao, executar, sucesso, nome, erroPadrao, depois }: Alternancia): void => {
        void unico(chave, async () => {
            const confirmado = await confirmarExclusao({ chaveConfirmar: ativar ? 'cadastros.reativar' : 'cadastros.desativar', ...confirmacao });
            if (!confirmado) return;
            setCarregando((c) => [...c, chave]);
            try {
                await executar();
                showToast(t(sucesso).replace('{nome}', nome), 'success');
                depois?.();
                await recarregar(true);
            } catch (erro) {
                showToast(traduzirErro(erro, erroPadrao), 'error');
            } finally {
                setCarregando((c) => c.filter((x) => x !== chave));
            }
        });
    };

    /** Row actions: admin only, and nothing while the rows on screen are still those of the previous tab. */
    const podeAgir = (): boolean => !bloquearSeNaoAdmin() && lista?.tipo === tipoAtual.current;

    const acoes: Acoes = {
        editarUsuario(usuario) {
            if (!podeAgir()) return;
            abrirDetalhe({ tipo: 'usuario', usuario, gatilho: `[data-editar-usuario-id="${usuario.id}"]`, focar: '#edit-usuario-nome' });
        },
        editarEquipamento(equipamento) {
            if (!podeAgir()) return;
            abrirDetalhe({ tipo: 'equipamento', equipamento, gatilho: `[data-ajustar-total-id="${equipamento.id}"]`, focar: '#edit-equipamento-modelo' });
        },
        renomearCategoria(categoria) {
            if (!podeAgir()) return;
            abrirDetalhe({ tipo: 'categoria', categoria, gatilho: `[data-renomear-categoria-id="${categoria.id}"]`, focar: '#edit-categoria-nome' });
        },
        editarResponsavel(responsavel) {
            if (!podeAgir()) return;
            abrirDetalhe({ tipo: 'responsavel', responsavel, gatilho: `[data-editar-responsavel-id="${responsavel.id}"]`, focar: '#edit-responsavel-nome' });
        },
        redefinirSenha(usuario) {
            if (!podeAgir()) return;
            if (usuario.id === getUsuario()?.id) {
                // Resetting your own password would revoke your current session; use the authenticated flow.
                showToast(t('feedback.redefinir_propria_senha'), 'warning');
                return;
            }
            abrirDetalhe({ tipo: 'senha', usuario, gatilho: `[data-menu-usuario-id="${usuario.id}"]`, focar: '#reset-senha-nova' });
        },
        reenviarConvite(usuario) {
            if (!podeAgir()) return;
            void unico(`convite-${usuario.id}`, async () => {
                try {
                    avisarConvite((await reenviarConvite(usuario.id)).conviteEnviado, usuario.login);
                } catch (erro) {
                    showToast(traduzirErro(erro, 'feedback.erro_reenviar_convite'), 'error');
                }
            });
        },
        cartaoRfid(usuario) {
            if (!podeAgir()) return;
            setEstadoRfid(usuario.possuiCartaoRfid ? 'vinculado' : 'vazio');
            abrirDetalhe({ tipo: 'rfid', usuario, gatilho: `[data-menu-usuario-id="${usuario.id}"]`, focar: null });
        },
        alternarUsuario(usuario) {
            if (!podeAgir()) return;
            const ativar = usuario.ativo === false;
            alternar({
                chave: `ativo-${usuario.id}`,
                ativar,
                confirmacao: {
                    titulo: t(ativar ? 'cadastros.reativar_titulo' : 'cadastros.desativar_titulo'),
                    mensagem: t(ativar ? 'cadastros.reativar_mensagem' : 'cadastros.desativar_mensagem').replace('{nome}', usuario.nome),
                    textoAtencao: ativar ? undefined : t('cadastros.desativar_aviso'),
                    iconeConfirmar: ativar ? 'person_check' : 'person_off',
                },
                executar: () => atualizarUsuario(usuario.id, { ativo: ativar }),
                sucesso: ativar ? 'feedback.usuario_reativado' : 'feedback.usuario_desativado',
                nome: usuario.nome,
                erroPadrao: 'feedback.erro_atualizar_usuario',
            });
        },
        alternarResponsavel(responsavel) {
            if (!podeAgir()) return;
            const ativar = responsavel.ativo === false;
            let contaAtiva = false;
            alternar({
                chave: `ativo-responsavel-${responsavel.id}`,
                ativar,
                confirmacao: {
                    titulo: t(ativar ? 'cadastros.reativar_responsavel_titulo' : 'cadastros.desativar_responsavel_titulo'),
                    mensagem: t(ativar ? 'cadastros.reativar_responsavel_mensagem' : 'cadastros.desativar_responsavel_mensagem').replace('{nome}', responsavel.nome),
                    textoAtencao: ativar ? undefined : t('cadastros.desativar_responsavel_aviso'),
                    iconeConfirmar: ativar ? 'person_check' : 'person_off',
                },
                // The loan form reads the shared store (active people only): the person appears/disappears there.
                executar: async () => {
                    const { usuario } = await atualizarResponsavel(responsavel.id, { ativo: ativar });
                    contaAtiva = !ativar && usuario?.ativo === true;
                    await carregarResponsaveis().catch(() => undefined);
                },
                depois: () => { if (contaAtiva) showToast(t('feedback.responsavel_conta_ativa').replace('{nome}', () => responsavel.nome), 'warning'); },
                sucesso: ativar ? 'feedback.responsavel_reativado' : 'feedback.responsavel_desativado',
                nome: responsavel.nome,
                erroPadrao: 'feedback.erro_atualizar_responsavel',
            });
        },
        alternarCatalogo(tipo, item) {
            if (!podeAgir()) return;
            const ativar = item.ativo === false;
            const nome = 'modelo' in item ? item.modelo : item.nome;
            const acao = ativar ? 'reativar' : 'desativar';
            alternar({
                chave: `ativo-${tipo}-${item.id}`,
                ativar,
                confirmacao: {
                    titulo: t(`cadastros.${acao}_${tipo}_titulo`),
                    mensagem: t(`cadastros.${acao}_${tipo}_mensagem`).replace('{nome}', nome),
                    textoAtencao: ativar ? undefined : t(`cadastros.desativar_${tipo}_aviso`),
                    iconeConfirmar: ativar ? 'check_circle' : 'block',
                },
                // The loan form and the Dashboard read the shared equipment store.
                executar: () => (tipo === 'equipamento' ? editarEquipamento(item.id, { ativo: ativar }) : atualizarCategoria(item.id, { ativo: ativar }))
                    .then(() => carregarEquipamentos().catch(() => undefined)),
                sucesso: `feedback.${tipo}_${ativar ? 'reativado' : 'desativado'}`,
                nome,
                erroPadrao: 'feedback.erro_ajustar_total',
            });
        },
    };

    const redefinir = async (usuario: Usuario, senha: string): Promise<void> => {
        setRedefinindo(true);
        try {
            await redefinirSenhaUsuario(usuario.id, senha);
            const aberto = detalheAtual.current;
            if (aberto?.tipo === 'senha' && aberto.usuario === usuario) voltar();
            showToast(t('feedback.senha_redefinida').replace('{nome}', usuario.nome), 'success');
            // The new password also ends a pending invitation.
            await recarregar(true);
        } catch (erro) {
            showToast(traduzirErro(erro, 'feedback.erro_redefinir_senha'), 'error');
        } finally {
            setRedefinindo(false);
        }
    };

    /** Only while the RFID panel still shows this user (it may have been left during the request). */
    const mostrarRfid = (id: number, estado: EstadoRfid): void => {
        const aberto = detalheAtual.current;
        if (aberto?.tipo === 'rfid' && aberto.usuario.id === id) setEstadoRfid(estado);
    };

    const gerarToken = async (usuario: Usuario, botao: 'gerar' | 'regerar'): Promise<void> => {
        if (bloquearSeNaoAdmin()) return;
        setRfidOcupado((o) => [...o, botao]);
        try {
            await gerarCartaoRfid(usuario.id);
            mostrarRfid(usuario.id, 'gravacao');
            atualizarUsuarioNaLista({ ...usuario, possuiCartaoRfid: true });
            showToast(t('feedback.leitor_pronto'), 'success');
        } catch (erro) {
            showToast(traduzirErro(erro, 'feedback.erro_gerar_token'), 'error');
        } finally {
            setRfidOcupado((o) => o.filter((x) => x !== botao));
        }
    };

    const revogarCartao = async (usuario: Usuario): Promise<void> => {
        if (bloquearSeNaoAdmin()) return;
        const confirmado = await confirmarExclusao({
            titulo: t('feedback.revogar_cartao'),
            mensagem: t('feedback.revogar_cartao_mensagem'),
            textoAtencao: t('feedback.revogar_cartao_atencao'),
        });
        if (!confirmado) return;
        setRfidOcupado((o) => [...o, 'revogar']);
        try {
            await revogarCartaoRfid(usuario.id);
            mostrarRfid(usuario.id, 'vazio');
            atualizarUsuarioNaLista({ ...usuario, possuiCartaoRfid: false });
            showToast(t('feedback.cartao_revogado'), 'success');
        } catch (erro) {
            showToast(traduzirErro(erro, 'feedback.erro_revogar_cartao'), 'error');
        } finally {
            setRfidOcupado((o) => o.filter((x) => x !== 'revogar'));
        }
    };

    /* ===== Render ===== */

    const conteudoDetalhe = (d: Detalhe) => {
        const contexto: ContextoEdicao = {
            concluir: () => { if (detalheAtual.current === d) voltar(); },
            recarregar: () => recarregar(true),
            unico,
        };
        switch (d.tipo) {
            case 'novo':
                return <FormNovo key={aberturas} tipo={d.vista.tipo} campos={d.vista.campos} salvando={criando} aoCancelar={() => voltar()}
                    aoCriar={(valores) => criar(d.vista.tipo, valores)} />;
            case 'lista': return <ListaProfessores key={aberturas} recarregar={contexto.recarregar} />;
            case 'usuario':
                return <FormUsuario key={aberturas} usuario={d.usuario} ehProprio={d.usuario.id === getUsuario()?.id}
                    usuarios={lista?.tipo === 'usuarios' ? lista.itens as Usuario[] : []} {...contexto} />;
            case 'equipamento': return <FormEquipamento key={aberturas} equipamento={d.equipamento} {...contexto} />;
            case 'categoria': return <FormCategoria key={aberturas} categoria={d.categoria} {...contexto} />;
            case 'responsavel': return <FormResponsavel key={aberturas} responsavel={d.responsavel} {...contexto} />;
            case 'senha':
                return <RedefinirSenha key={aberturas} usuario={d.usuario} salvando={redefinindo} aoCancelar={() => voltar()}
                    aoRedefinir={(senha) => { void redefinir(d.usuario, senha); }} />;
            case 'rfid':
                return <CartaoRfid key={aberturas} usuario={d.usuario} estado={estadoRfid} ocupado={rfidOcupado}
                    aoGerar={(botao) => { void gerarToken(d.usuario, botao); }} aoRevogar={() => { void revogarCartao(d.usuario); }} />;
        }
    };

    const config = getConfig(vista?.tipo);
    const [titulo, subtitulo] = detalhe ? titulos(detalhe) : ['', ''];

    return (
        <>
            <h2 className="panel-title">
                <span className="icon-badge icon-badge--lg icon-badge--primary"><Icone nome="list_alt" /></span>
                {` ${t('shell.cadastros')}`}
            </h2>
            <p className="panel-subtitle">{t('shell.selecione_um_modulo_para_visualizar_adic')}</p>
            {/* F43/F20: the four modules are tabs on the page; the list (the "sheet") renders inline below them. */}
            <div className="controle-tabs-row max-w-page mt-6">
                <div className="controle-tabs" id="cadastros-abas" role="tablist" aria-label={t('shell.cadastros')} onKeyDown={teclasDasAbas}>
                    {ABAS.flatMap(({ tipo, icone, rotulo }) => [
                        <button key={tipo} {...propsAba(tipo === aba)} className={cx('controle-tab-link cadastro-aba', tipo === aba && 'active')}
                            id={`cadastros-tab-${tipo}`} aria-controls={semLista(tipo) ? `cadastros-${tipo}` : 'modal-cadastro'} data-tab={tipo} data-cadastro={tipo} data-requires-admin=""
                            onClick={() => abrirAba(tipo)}>
                            <Icone nome={icone} />{t(rotulo)}
                        </button>,
                        ' ',
                    ]).slice(0, -1)}
                </div>
            </div>
            <div id="cadastros-horarios" className="max-w-page mt-4" role="tabpanel" aria-labelledby="cadastros-tab-horarios" hidden={aba !== 'horarios'}>
                {aba === 'horarios' && <Horarios key={visitas} />}
            </div>
            <div id="cadastros-atividade" className="max-w-page mt-4" role="tabpanel" aria-labelledby="cadastros-tab-atividade" hidden={aba !== 'atividade'}>
                {aba === 'atividade' && <Atividade key={visitas} />}
            </div>
            {/* Escape steps back from the detail view to the list. */}
            <div className="modal-overlay modal-overlay--inline active" id="modal-cadastro" role="tabpanel" aria-labelledby={`cadastros-tab-${aba}`}
                hidden={semLista(aba)} ref={overlay} onKeyDown={(e) => {
                    if (e.key !== 'Escape' || !detalheAtual.current) return;
                    e.stopPropagation();
                    voltar();
                }}>
                <div ref={caixa} className={cx('modal-box modal-box--md cadastro-sheet', detalhe && 'cadastro-sheet--detalhe')}
                    aria-labelledby={aberturas ? 'cadastro-detalhe-titulo' : undefined}
                    onFocus={(e) => {
                        if (e.target.matches('input, select, textarea') && ehMobile()) manterCampoVisivel(e.target);
                    }}>
                    <div className="modal-header" hidden={!!detalhe}>
                        <span className={`modal-header-icon modal-header-icon-${config?.iconeClasse ?? 'primary'}`} id="cadastro-modal-icon">
                            <span className="material-symbols-outlined" id="cadastro-modal-icon-symbol" aria-hidden="true">{config?.icone ?? 'devices'}</span>
                        </span>
                        <div className="modal-header-titles">
                            <h3 id="cadastro-modal-title">{t(config?.titulo ?? 'shell.titulo')}</h3>
                            <p className="text-sm font-normal text-muted leading-cozy" id="cadastro-modal-subtitle">{config && t(config.descricao)}</p>
                        </div>
                    </div>
                    <div className="modal-body" hidden={!!detalhe}>
                        <div className="mt-0 flex flex-col gap-2 min-w-0">
                            <div className="cadastro-lista-ferramentas">
                                <div className="controle-busca-wrap cadastro-busca-wrap">
                                    <Icone nome="search" />
                                    {' '}
                                    <input type="search" id="cadastro-modal-busca" name="cadastro-modal-busca" ref={campoBusca} placeholder={t('cadastros.buscar')}
                                        aria-label={t('cadastros.buscar')} autoComplete="off" aria-keyshortcuts="/" value={busca}
                                        onChange={(e) => {
                                            setBusca(e.target.value);
                                            setLista((l) => l && { ...l, status: 'ok' });
                                        }} />
                                    {' '}
                                    <kbd className="atalho-dica" aria-hidden="true">/</kbd>
                                </div>
                                {vista?.tipo === 'usuarios' && (
                                    <button className="btn btn-neutral" id="cadastro-lista-professores" type="button" onClick={() => {
                                        if (!bloquearSeNaoAdmin()) abrirDetalhe({ tipo: 'lista', gatilho: '#cadastro-lista-professores', focar: '#lista-professores' });
                                    }}>
                                        <Icone nome="group_add" />{` ${t('cadastros.lista_titulo')}`}
                                    </button>
                                )}
                                <button className="btn btn-primary" id="cadastro-modal-novo" type="button" onClick={() => {
                                    if (bloquearSeNaoAdmin() || !vista) return;
                                    const primeiro = vista.campos[0]?.campo.id;
                                    abrirDetalhe({ tipo: 'novo', vista, gatilho: '#cadastro-modal-novo', focar: primeiro ? `#${primeiro}` : null });
                                }}>
                                    <Icone nome="add" />
                                    {' '}
                                    <span id="cadastro-modal-novo-texto">{t(config?.novo ?? 'shell.novo')}</span>
                                </button>
                            </div>
                            <div className="cadastro-modal-list" id="cadastro-modal-list">
                                {lista?.status === 'carregando' && <div className="cadastro-modal-empty">{t('cadastros.carregando')}</div>}
                                {lista?.status === 'erro' && <div className="cadastro-modal-empty">{t('cadastros.nao_foi_possivel_carregar_os_registros')}</div>}
                                {lista?.status === 'ok' && (
                                    <Registros key={lista.versao} tipo={lista.tipo} itens={lista.itens} termo={busca} acoes={acoes} carregando={carregando}
                                        usuarioAtualId={getUsuario()?.id ?? null} menuAberto={menuAberto} aoMenu={setMenuAberto}
                                        aoLimpar={() => { campoBusca.current?.focus(); setBusca(''); }} />
                                )}
                            </div>
                        </div>
                    </div>
                    <section className="cadastro-detalhe" id="cadastro-modal-detalhe" hidden={!detalhe} aria-labelledby="cadastro-detalhe-titulo">
                        <div className="cadastro-detalhe-header">
                            <button type="button" className="cadastro-detalhe-voltar" data-edicao-voltar="" onClick={() => voltar()}
                                aria-label={t('cadastros.voltar_lista')}>
                                <Icone nome="arrow_back" />
                                <span className="cadastro-detalhe-voltar-texto">{t('cadastros.voltar')}</span>
                            </button>
                            <div className="flex flex-col gap-0.75 min-w-0 max-w-full">
                                <h3 className="cadastro-detalhe-titulo" id="cadastro-detalhe-titulo" tabIndex={-1}>{titulo}</h3>
                                <p className="text-sm font-normal text-muted leading-cozy wrap-anywhere" id="cadastro-detalhe-subtitulo" hidden={!subtitulo}>{subtitulo}</p>
                            </div>
                        </div>
                        {detalhe ? conteudoDetalhe(detalhe) : (
                            <>
                                <div className="cadastro-detalhe-body" id="cadastro-detalhe-body" />
                                <div className="cadastro-detalhe-footer" id="cadastro-detalhe-footer" hidden />
                            </>
                        )}
                    </section>
                </div>
            </div>
        </>
    );
}
