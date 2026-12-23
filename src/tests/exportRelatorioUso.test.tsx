// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
    window.matchMedia ??= (() => ({ matches: false, addEventListener: () => {} })) as unknown as typeof window.matchMedia;
    return { autenticado: true, professor: false, obter: vi.fn(), xlsx: vi.fn(), pdf: vi.fn() };
});
vi.mock('../core/state/authStore.js', async (original) => ({ ...await original<object>(), isAutenticado: () => mocks.autenticado }));
vi.mock('../core/auth/permissions.js', () => ({ isEquipe: () => mocks.autenticado && !mocks.professor, isAdmin: () => false }));
vi.mock('../core/api/consultas.js', () => ({ obterRelatorioUso: mocks.obter }));
vi.mock('../core/services/excel.js', () => ({ gerarArquivoXlsx: mocks.xlsx, baixarArquivoXlsx: vi.fn() }));
vi.mock('../core/services/pdf.js', () => ({ gerarBaixarPdf: mocks.pdf }));

import { ExportarPainel } from '../features/exportar/ExportarPainel.js';
import { exportarDados } from '../features/exportar/service.js';
import { definirIdioma } from '../core/state/i18nStore.js';
import { concluirCarga, falharCarga, registrarCarregador } from '../core/state/loadStatus.js';

const relatorio = (emprestimos: number) => ({
    de: '', ate: '',
    totais: { emprestimos, unidades: 5, emUso: 1, atrasos: 2, naoRetirados: 0, mediaMinutos: 125 },
    ocorrencias: { observacoes: 1, manutencoes: 2, quebrados: 3, baixas: 4 },
    porModelo: [{ equipamentoId: 9, modelo: '=M', categoria: 'C', emprestimos, unidades: 5, problemas: 1, baixas: 0 }],
    porResponsavel: [{ responsavelId: 7, nome: 'Ana', emprestimos, unidades: 5, atrasos: 2 }],
    porHora: [{ hora: 8, emprestimos }]
});
const filtros = { tipoDados: 'uso', dataInicial: '2026-12-01', dataFinal: '2026-12-31', formato: 'excel', equipamentoIds: [], observacao: '' };

describe('relatório de uso', () => {
    beforeEach(() => { definirIdioma('pt'); mocks.obter.mockReset(); mocks.xlsx.mockClear(); mocks.pdf.mockClear(); mocks.autenticado = true; mocks.professor = false; });
    afterEach(cleanup);

    it('Excel: uma aba por tabela, período completo com fuso', async () => {
        mocks.obter.mockResolvedValue(relatorio(3));
        await exportarDados(filtros);
        expect(mocks.obter.mock.calls[0]![0]).toMatch(/^2026-12-01T00:00:00\.000[+-]/);
        expect(mocks.obter.mock.calls[0]![1]).toMatch(/^2026-12-31T23:59:59\.999[+-]/);
        const [totais, nome, outras] = mocks.xlsx.mock.calls[0]!;
        expect(nome).toBe('Totais');
        expect(totais).toContainEqual(['Duração média', '2 h 5 min']);
        expect(outras.map((a: { nome: string }) => a.nome)).toEqual(['Ocorrências', 'Por modelo', 'Por responsável', 'Por horário']);
        expect(outras[1].matriz[1]).toEqual(['=M', 'C', 3, 5, 1, 0]);
        expect(outras[3].matriz[1]).toEqual(['08:00–08:59', 3]);
    });

    it('PDF: totais e uma seção por tabela', async () => {
        mocks.obter.mockResolvedValue(relatorio(3));
        await exportarDados({ ...filtros, formato: 'pdf' });
        expect(mocks.pdf.mock.calls[0]![5]).toHaveLength(4);
    });

    it('período só com ocorrências gera arquivo', async () => {
        mocks.obter.mockResolvedValue(relatorio(0));
        await exportarDados(filtros);
        expect(mocks.xlsx).toHaveBeenCalled();
    });

    it('período sem nada não gera arquivo', async () => {
        mocks.obter.mockResolvedValue({ ...relatorio(0), ocorrencias: { observacoes: 0, manutencoes: 0, quebrados: 0, baixas: 0 } });
        await expect(exportarDados(filtros)).rejects.toThrow('exportar.sem_registros');
        expect(mocks.xlsx).not.toHaveBeenCalled();
    });

    it('a escolha de quem saiu não fica para o próximo', () => {
        const { rerender } = render(<ExportarPainel />);
        fireEvent.click(document.querySelector('[data-tipo="uso"]')!);
        mocks.autenticado = false;
        rerender(<ExportarPainel />);
        expect(document.querySelector('[data-tipo="devolucoes"]')!.getAttribute('aria-pressed')).toBe('true');
    });

    it('equipamentos: espera as listas; se falharam, tenta de novo em vez de gerar incompleto', () => {
        render(<ExportarPainel />);
        fireEvent.click(document.querySelector('[data-tipo="equipamentos"]')!);
        const botao = () => document.querySelector<HTMLButtonElement>('.exportar-resumo-btn')!;
        expect(botao().disabled).toBe(true);
        act(() => { concluirCarga('equipamentos'); falharCarga('ocorrencias'); });
        expect(botao().disabled).toBe(false);
        const recarregar = vi.fn(() => new Promise(() => undefined));
        registrarCarregador('ocorrencias', recarregar);
        fireEvent.submit(document.getElementById('form-exportar')!);
        expect(recarregar).toHaveBeenCalledOnce();
        expect(botao().disabled).toBe(true);
    });

    it('só a equipe vê o tipo, sem CSV', () => {
        const card = () => document.querySelector<HTMLButtonElement>('[data-tipo="uso"]');
        render(<ExportarPainel />);
        fireEvent.click(card()!);
        expect(document.querySelector('[data-formato="csv"]')).toBeNull();
        expect(document.getElementById('resumo-formato')!.textContent).toBe('PDF (.pdf)');
        cleanup();
        mocks.professor = true;
        render(<ExportarPainel />);
        expect(card()).toBeNull();
        cleanup();
        mocks.professor = false;
        mocks.autenticado = false;
        render(<ExportarPainel />);
        expect(card()).toBeNull();
    });
});
