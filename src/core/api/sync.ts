import { http } from './apiClient.js';
import { registrarAmostra } from '../time/serverClock.js';

export interface EstadoSync {
    serverTime: string;
    cursor: string;
    entidades: string[];
}

/**
 * Consulta leve de mudanças (cursor do AuditLog). A própria rota é passiva (não renova a atividade do admin): o cabeçalho
 * de leitura automática só faria o navegador pedir permissão a cada consulta, porque o endereço muda sempre.
 * Aproveita a resposta para calibrar o relógio do servidor.
 */
export async function obterEstadoSync(desde?: string): Promise<EstadoSync> {
    const consulta = desde !== undefined && desde !== '' ? `?desde=${encodeURIComponent(desde)}` : '';
    const t0 = Date.now();
    const estado = await http.get<EstadoSync>(`/sync/estado${consulta}`);
    const t1 = Date.now();
    if (estado && typeof estado.serverTime === 'string') registrarAmostra(estado.serverTime, t0, t1);
    return estado;
}
