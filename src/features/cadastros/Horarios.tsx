import { useEffect, useState } from 'react';
import { ApiError, atualizarGradeHoraria } from '../../core/api/apiClient.js';
import { obterGradeEditavel, salvarGradeHoraria, type GradeEditavel } from '../../core/api/operacao.js';
import { bloquearSeNaoAdmin } from '../../core/auth/guestGate.js';
import { t, traduzirErro } from '../../core/state/i18nStore.js';
import { confirmarAcao, showToast } from '../../core/ui/index.js';
import type { Aula } from '../../core/utils/gradeHoraria.js';
import { formatarQuandoRelativo } from '../../core/utils/quandoRelativo.js';
import { Botao } from '../../shared/react/Botao.js';
import { ErroCarga, Esqueleto } from '../../shared/react/estados.js';
import { Icone } from '../../shared/react/Icone.js';
import { Switch } from '../config/Switch.js';
import { digitarHorario, errosDaGrade, MAXIMO_AULAS, paraApi, paraFormulario, proximaAula, type TurnoForm } from './grade.js';

/** School timetable (administrators): lesson times behind the teachers' deadlines and the end-of-shift summary. */
export function Horarios() {
    const [salva, setSalva] = useState<GradeEditavel | null>(null);
    const [form, setForm] = useState<TurnoForm[]>([]);
    const [erro, setErro] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [tentativa, setTentativa] = useState(0);

    const mostrar = (grade: GradeEditavel): void => {
        setSalva(grade);
        setForm(paraFormulario(grade.turnos, grade.padrao));
    };

    useEffect(() => {
        let ativo = true;
        setErro(false);
        obterGradeEditavel().then((grade) => { if (ativo) mostrar(grade); }).catch(() => { if (ativo) setErro(true); });
        return () => { ativo = false; };
    }, [tentativa]);

    if (erro) return <ErroCarga aoTentar={() => setTentativa((n) => n + 1)} />;
    if (!salva) return <Esqueleto linhas={5} />;

    const erros = errosDaGrade(form);
    const mudou = (turnos: GradeEditavel['turnos']): boolean => JSON.stringify(paraApi(form)) !== JSON.stringify(turnos);
    const mudarTurno = (id: string, dados: Partial<TurnoForm>): void => setForm((f) => f.map((turno) => (turno.id === id ? { ...turno, ...dados } : turno)));
    const mudarAula = (turno: TurnoForm, i: number, dados: Partial<Aula>): void =>
        mudarTurno(turno.id, { aulas: turno.aulas.map((aula, j) => (j === i ? { ...aula, ...dados } : aula)) });

    const salvar = async (confirmar = false): Promise<void> => {
        if (bloquearSeNaoAdmin()) return;
        setSalvando(true);
        try {
            mostrar(await salvarGradeHoraria(paraApi(form), confirmar));
            showToast(t('grade.salva'), 'success');
            void atualizarGradeHoraria();
        } catch (e) {
            if (!confirmar && e instanceof ApiError && e.payload?.erro === 'backend.grade.reservas_fora_da_grade') {
                const seguir = await confirmarAcao({
                    titulo: 'grade.reservas_titulo',
                    mensagem: t(e.payload.reservas === 1 ? 'grade.reservas_uma' : 'grade.reservas_varias').replace('{n}', String(e.payload.reservas)),
                    rotuloConfirmar: 'grade.salvar',
                    variante: 'warning',
                    icone: 'schedule',
                });
                if (seguir) await salvar(true);
            } else showToast(traduzirErro(e, 'feedback.erro_salvar_registro'), 'error');
        } finally {
            setSalvando(false);
        }
    };

    return (
        <form id="form-grade" onSubmit={(e) => { e.preventDefault(); void salvar(); }}>
            <div className="grade-turnos">
                {form.map((turno) => {
                    const nome = t(`grade.${turno.id}`);
                    return (
                        <section key={turno.id} className="grade-turno" aria-labelledby={`grade-${turno.id}`} data-turno={turno.id}>
                            <header className="grade-turno-topo">
                                <h3 id={`grade-${turno.id}`}>{nome}</h3>
                                <Switch ativo={turno.ligado} aria-labelledby={`grade-${turno.id}`} disabled={turno.ligado && form.filter((x) => x.ligado).length === 1}
                                    onClick={() => mudarTurno(turno.id, { ligado: !turno.ligado })} />
                            </header>
                            {turno.ligado && (
                                <>
                                    <ol className="grade-aulas">
                                        {turno.aulas.map((aula, i) => {
                                            const chave = `${turno.id}-${i}`;
                                            const aulaNome = t('grade.aula').replace('{n}', String(i + 1));
                                            const problema = erros.get(chave);
                                            const campo = (qual: keyof Aula) => (
                                                <input type="text" inputMode="numeric" autoComplete="off" maxLength={5} placeholder="00:00" id={`grade-${chave}-${qual}`} required value={aula[qual]} aria-label={`${nome}, ${aulaNome}: ${t(`grade.${qual}`)}`}
                                                    aria-invalid={!!problema || undefined} aria-describedby={problema ? `grade-${chave}-problema` : undefined}
                                                    onChange={(e) => mudarAula(turno, i, { [qual]: digitarHorario(e.target.value) })}
                                                    onBlur={(e) => mudarAula(turno, i, { [qual]: digitarHorario(e.target.value, true) })} />
                                            );
                                            return (
                                                <li key={i}>
                                                    <div className="grade-aula form-group">
                                                        <span className="grade-aula-nome">{aulaNome}</span>
                                                        {campo('inicio')}
                                                        {campo('fim')}
                                                        <button type="button" className="item-emprestimo-remover" disabled={turno.aulas.length === 1}
                                                            aria-label={`${t('grade.remover_aula')}: ${nome}, ${aulaNome}`} title={t('grade.remover_aula')}
                                                            onClick={() => mudarTurno(turno.id, { aulas: turno.aulas.filter((_, j) => j !== i) })}>
                                                            <Icone nome="close" />
                                                        </button>
                                                    </div>
                                                    {problema && <p className="form-error" id={`grade-${chave}-problema`}>{t(problema)}</p>}
                                                </li>
                                            );
                                        })}
                                    </ol>
                                    {turno.aulas.length < MAXIMO_AULAS && (
                                        <button type="button" className="btn btn-neutral btn-sm" data-adicionar-aula=""
                                            onClick={() => mudarTurno(turno.id, { aulas: [...turno.aulas, proximaAula(turno.aulas)] })}>
                                            <Icone nome="add" />{` ${t('grade.adicionar_aula')}`}
                                        </button>
                                    )}
                                </>
                            )}
                        </section>
                    );
                })}
            </div>
            <div className="grade-rodape">
                {salva.atualizadoEm && salva.atualizadoPor && (
                    <p className="grade-autoria">{t('grade.alterada_por').replace('{nome}', () => salva.atualizadoPor!.nome).replace('{quando}', formatarQuandoRelativo(salva.atualizadoEm))}</p>
                )}
                <button type="button" className="btn btn-neutral" id="btn-grade-padrao" disabled={!mudou(salva.padrao)}
                    onClick={() => setForm(paraFormulario(salva.padrao, salva.padrao))}>
                    <Icone nome="restart_alt" />{` ${t('grade.restaurar')}`}
                </button>
                <Botao type="submit" className="btn btn-primary" id="btn-grade-salvar" carregando={salvando} disabled={erros.size > 0 || !mudou(salva.turnos)}>
                    <Icone nome="save" />{` ${t('grade.salvar')}`}
                </Botao>
            </div>
        </form>
    );
}
