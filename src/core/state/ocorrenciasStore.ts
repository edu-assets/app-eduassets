import {
    listarOcorrencias,
    criarOcorrencia,
    atualizarOcorrencia,
    resolverOcorrencia,
    excluirOcorrencia
} from '../api/ocorrencias.js';
import type { AgendamentoAfetado, DesfechoOcorrencia, Ocorrencia, OcorrenciaUI, OcorrenciaCreatePayload, OcorrenciaUpdatePayload } from '../../types/index.js';
import type { OpcoesLeitura } from '../api/apiClient.js';
import { iniciarCarga, concluirCarga, falharCarga, reiniciarCarga, registrarCarregador } from './loadStatus.js';
import { getSessionDataVersion } from './sessionDataVersion.js';
import { carregarEquipamentos } from './equipamentoStore.js';
import { extrairAutoria } from '../utils/autoria.js';
import { extrairAgendamentosAfetados } from '../utils/agendamentosAfetados.js';
import { criarLeituraOrdenada, mesmoConteudo } from './leituraOrdenada.js';

type OcorrenciaListener = (ocorrencias: OcorrenciaUI[]) => void;

let ocorrencias: OcorrenciaUI[] = [];
let listeners: OcorrenciaListener[] = [];

const leituras = criarLeituraOrdenada();

export async function carregarOcorrencias(opcoes?: OpcoesLeitura): Promise<OcorrenciaUI[]> {
    const version = getSessionDataVersion();
    const leitura = leituras.iniciar();
    iniciarCarga('ocorrencias');
    let dados: Awaited<ReturnType<typeof listarOcorrencias>>;
    try {
        dados = await listarOcorrencias(opcoes);
    } catch (erro) {
        if (version === getSessionDataVersion()) falharCarga('ocorrencias');
        throw erro;
    }
    if (version !== getSessionDataVersion() || !leituras.podeAplicar(leitura)) return ocorrencias;
    const novas = dados.map(mapOcorrencia);
    if (mesmoConteudo(novas, ocorrencias)) {
        concluirCarga('ocorrencias');
        return ocorrencias;
    }
    ocorrencias = novas;
    notify();
    concluirCarga('ocorrencias');
    return ocorrencias;
}

registrarCarregador('ocorrencias', () => carregarOcorrencias());

export function limparOcorrencias(): void {
    reiniciarCarga('ocorrencias');
    ocorrencias = [];
    notify();
}

export function getOcorrencias(): OcorrenciaUI[] {
    return ocorrencias;
}

export function getOcorrenciasPorTipo(tipo: string): OcorrenciaUI[] {
    const lista = ocorrencias.filter((ocorrencia) => ocorrencia.tipo === tipo);
    if (tipo !== 'resolvidos') return lista;
    // The API sorts by creation date, but Resolvidos shows the resolution date: newest resolution first.
    const quando = (o: OcorrenciaUI): number => Date.parse(o.resolvidoEm || o.registradoEm) || 0;
    return lista.sort((a, b) => quando(b) - quando(a));
}

/** Devolve os agendamentos que a ocorrência deixou sem unidades suficientes (vazio se nenhum / API antiga). */
export async function addOcorrencia(dados: OcorrenciaCreatePayload): Promise<AgendamentoAfetado[]> {
    const resposta = await criarOcorrencia(dados);
    await recarregarAposMutacao();
    return extrairAgendamentosAfetados(resposta);
}

export async function updateOcorrencia(id: number, dados: OcorrenciaUpdatePayload): Promise<AgendamentoAfetado[]> {
    const resposta = await atualizarOcorrencia(id, dados);
    await recarregarAposMutacao();
    return extrairAgendamentosAfetados(resposta);
}

export async function resolveOcorrencia(id: number, medidasTomadas: string, desfecho?: DesfechoOcorrencia): Promise<void> {
    await resolverOcorrencia(id, medidasTomadas, desfecho);
    await recarregarAposMutacao();
}

/** F42: resolve several records with the same measures; one failure does not stop the others; one reload at the end. */
export async function resolveOcorrencias(ids: number[], medidasTomadas: string): Promise<{ resolvidas: number[]; falhas: number[] }> {
    const resolvidas: number[] = [];
    const falhas: number[] = [];
    for (const id of ids) {
        try {
            await resolverOcorrencia(id, medidasTomadas);
            resolvidas.push(id);
        } catch {
            falhas.push(id);
        }
    }
    await recarregarAposMutacao();
    return { resolvidas, falhas };
}

export async function deleteOcorrencia(id: number): Promise<void> {
    await excluirOcorrencia(id);
    await recarregarAposMutacao();
}

// Criar, resolver e excluir ocorrências alteram quantidadeQuebrada/disponível dos equipamentos no servidor.
async function recarregarAposMutacao(): Promise<void> {
    // A operação já foi aplicada: uma falha ao recarregar as listas não deve parecer falha do registro
    // (o usuário repetiria a ação); a sincronização ao vivo corrige em seguida.
    const resultados = await Promise.allSettled([carregarOcorrencias(), carregarEquipamentos()]);
    resultados.forEach((resultado) => {
        if (resultado.status === 'rejected') console.warn('[eduAssets] Falha ao recarregar após a operação:', resultado.reason);
    });
}

export function subscribe(callback: OcorrenciaListener): () => void {
    listeners.push(callback);
    return () => {
        listeners = listeners.filter((listener) => listener !== callback);
    };
}

function notify(): void {
    listeners.forEach((callback) => callback(ocorrencias));
}

function pessoaDaDevolucao(emprestimo: Ocorrencia['emprestimo']): string {
    if (!emprestimo) return '';
    const { solicitanteNome, responsavel } = emprestimo;
    return solicitanteNome === responsavel.nome ? responsavel.nome : `${responsavel.nome} · ${solicitanteNome}`;
}

function mapOcorrencia(ocorrencia: Ocorrencia): OcorrenciaUI {
    const status: OcorrenciaUI['status'] = ocorrencia.status === 'RESOLVIDO' ? 'resolvidos' : 'aberto';

    return {
        id: ocorrencia.id,
        equipamentoId: ocorrencia.equipamentoId,
        tipo: status === 'resolvidos' ? 'resolvidos' : String(ocorrencia.tipo ?? '').toLowerCase(),
        status,
        categoria: ocorrencia.equipamento?.categoria?.nome ?? '',
        modelo: ocorrencia.equipamento?.modelo ?? '',
        numero: ocorrencia.numero ?? '',
        problema: ocorrencia.problema ?? '',
        descricao: ocorrencia.descricao ?? '',
        registradoEm: ocorrencia.createdAt,
        resolvidoEm: ocorrencia.resolvidoEm ?? '',
        medidas: ocorrencia.medidasTomadas ?? '',
        desfecho: ocorrencia.desfecho ?? null,
        devolvidoPorPessoa: pessoaDaDevolucao(ocorrencia.emprestimo),
        ...extrairAutoria(ocorrencia)
    };
}
