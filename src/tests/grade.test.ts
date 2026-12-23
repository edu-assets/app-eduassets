import { describe, expect, it } from 'vitest';
import { digitarHorario, errosDaGrade, paraApi, paraFormulario, proximaAula } from '../features/cadastros/grade.js';

const aula = (inicio: string, fim: string) => ({ inicio, fim });
const PADRAO = [
    { id: 'manha', aulas: [aula('07:00', '07:50'), aula('07:50', '08:40')] },
    { id: 'tarde', aulas: [aula('13:00', '13:50')] },
    { id: 'noite', aulas: [aula('19:00', '19:50')] },
];

describe('grade horária: formulário', () => {
    it('turno desligado guarda as aulas do padrão e não vai para a API', () => {
        const form = paraFormulario([PADRAO[0]!, PADRAO[2]!], PADRAO);
        expect(form.map((t) => [t.id, t.ligado, t.aulas.length])).toEqual([['manha', true, 2], ['tarde', false, 1], ['noite', true, 1]]);
        expect(paraApi(form)).toEqual([PADRAO[0], PADRAO[2]]);
    });

    it('aponta a aula errada: vazia, invertida ou por cima da anterior, inclusive de outro turno', () => {
        const erros = (manha: ReturnType<typeof aula>[], tarde = [aula('13:00', '13:50')]) =>
            Object.fromEntries(errosDaGrade(paraFormulario([{ id: 'manha', aulas: manha }, { id: 'tarde', aulas: tarde }], PADRAO)));
        expect(erros(PADRAO[0]!.aulas)).toEqual({});
        expect(erros([aula('07:00', '')])).toEqual({ 'manha-0': 'grade.erro_vazia' });
        expect(erros([aula('25:00', '26:00')])).toEqual({ 'manha-0': 'grade.erro_vazia' });
        expect(erros([aula('08:00', '07:00')])).toEqual({ 'manha-0': 'grade.erro_ordem' });
        expect(erros([aula('07:00', '07:50'), aula('07:40', '08:30')])).toEqual({ 'manha-1': 'grade.erro_sobreposta' });
        expect(erros([aula('07:00', '13:10')])).toEqual({ 'tarde-0': 'grade.erro_sobreposta' });
    });

    it('digita sem os dois-pontos', () => {
        expect(digitarHorario('0750')).toBe('07:50');
        expect(digitarHorario('07:')).toBe('07');
        expect(digitarHorario('750', true)).toBe('07:50');
        expect(digitarHorario('7:50', true)).toBe('07:50');
    });

    it('a aula nova começa no fim da última, com a mesma duração, sem passar da meia-noite', () => {
        expect(proximaAula([aula('07:00', '07:50')])).toEqual(aula('07:50', '08:40'));
        expect(proximaAula([aula('22:40', '23:30')])).toEqual(aula('', ''));
        expect(proximaAula([])).toEqual(aula('', ''));
    });
});
