import { isProfessor } from '../../core/auth/permissions.js';

export type Tipo = 'observacao' | 'manutencao' | 'quebrado' | 'resolvidos';

export const TIPOS: Tipo[] = ['observacao', 'manutencao', 'quebrado', 'resolvidos'];

export const ABAS: Record<Tipo, { rotulo: string; icone: string }> = {
    observacao: { rotulo: 'devolucao.resolver_nota', icone: 'chat_bubble' },
    manutencao: { rotulo: 'shell.manutencao', icone: 'build' },
    quebrado: { rotulo: 'dashboard.quebrado', icone: 'heart_broken' },
    resolvidos: { rotulo: 'shell.resolvidos', icone: 'task_alt' }
};

/** In the order of the "Problema" options. */
export const PROBLEMAS: Record<string, { label: string; icon: string }> = {
    tela: { label: 'controle.tela', icon: 'monitor' },
    audio: { label: 'controle.audio', icon: 'headphones' },
    bateria: { label: 'controle.bateria', icon: 'battery_alert' },
    cabo: { label: 'controle.cabo', icon: 'cable' },
    touch: { label: 'controle.touch', icon: 'touch_app' },
    teclado: { label: 'controle.teclado', icon: 'keyboard' },
    botao: { label: 'controle.botao', icon: 'smart_button' },
    carcaca: { label: 'controle.carcaca', icon: 'construction' },
    outro: { label: 'controle.outro', icon: 'help' }
};

/** Open maintenance and broken records can be resolved, one by one or in bulk; the API refuses teachers. */
export const podeResolver = (tipo: Tipo): boolean => (tipo === 'manutencao' || tipo === 'quebrado') && !isProfessor();
