import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { obterGradeHoraria, subscribeGradeHoraria } from '../../core/api/apiClient.js';
import { t } from '../../core/state/i18nStore.js';
import { agora } from '../../core/time/serverClock.js';
import { criarDataHoraPicker, type FlatpickrInstance } from '../../core/ui/datepicker.js';
import { aulasRestantes, type GradeHoraria } from '../../core/utils/gradeHoraria.js';
import { CampoData } from '../../shared/react/CampoData.js';
import { cx } from '../../shared/react/classes.js';
import { useIdioma, useUltimo } from '../../shared/react/hooks.js';
import { Icone } from '../../shared/react/Icone.js';
import { limitePrazo, textoAte } from './prazoAulas.js';

type Aulas = '1' | '2' | '3';
type Escolha = Aulas | 'outro';
const PADRAO: Escolha = '2';
const AULAS: Aulas[] = ['1', '2', '3'];

/**
 * "Devolver até" of a teacher account: 1, 2 (default) or 3 lessons counted from `retirada` (the pickup; for
 * "Estender", the current deadline), inside its shift, or another time. A same-day loan ends by the last lesson of
 * the day; a reservation may run up to 15 days. `limite` replaces the latest time of "Outro horário".
 */
export function usePrazoAulas(retirada: Date, limite?: () => Date | undefined) {
    useIdioma();
    const [grade, setGrade] = useState<GradeHoraria | null>();
    const [preferida, setPreferida] = useState<Escolha>(PADRAO);
    const [outro, setOutro] = useState<Date | null>(null);
    const picker = useRef<FlatpickrInstance>(null);
    const atual = useUltimo({ retirada, limite, grade });
    useEffect(() => {
        const ler = (): void => { void obterGradeHoraria().then(setGrade); };
        ler();
        return subscribeGradeHoraria(ler);
    }, []);

    const aulas = grade ? aulasRestantes(retirada, grade) : [];
    const fins: Record<Aulas, Date | null> = { 1: aulas[0]?.fim ?? null, 2: aulas[1]?.fim ?? null, 3: aulas[2]?.fim ?? null };
    // A choice that no longer fits (fewer lessons left in the shift) falls back to the longest that does.
    const cabem = (['3', '2', '1'] as const).filter((n) => fins[n] && Number(n) <= Number(preferida));
    const carregando = grade === undefined;
    const efetiva: Escolha = preferida === 'outro' || carregando ? preferida : cabem[0] ?? 'outro';

    return {
        retirada, fins, efetiva, outro, picker, setOutro, carregando,
        semAulas: !carregando && !aulas.length,
        /** The chosen return time; null when none applies (no lessons left and no other time picked). */
        fim: efetiva === 'outro' ? outro : fins[efetiva],
        minDate: () => atual.current.retirada,
        maxDate: () => (atual.current.limite ? atual.current.limite() : limitePrazo(atual.current.retirada, atual.current.grade ?? null, agora())),
        escolher: (escolha: Escolha): void => {
            // On screen before open(), and still inside the click: phones only open the native picker from a gesture.
            flushSync(() => setPreferida(escolha));
            if (escolha === 'outro' && !outro) picker.current?.open();
        },
        reset: (): void => {
            setPreferida(PADRAO);
            setOutro(null);
            picker.current?.clear(false);
        },
    };
}

export type PrazoAulas = ReturnType<typeof usePrazoAulas>;

/** `modal`: inside "Estender" (own labels, calendar kept in the dialog because of the focus trap). */
export function SeletorPrazo({ prazo, modal = false }: { prazo: PrazoAulas; modal?: boolean }) {
    const { fins, efetiva, outro, retirada } = prazo;
    const rotulo = modal ? { 'aria-label': t('emprestimo.devolver_ate') } : { 'aria-labelledby': 'prazo-aulas-rotulo' };
    const nomes = modal
        ? { 1: 'emprestimo.mais_uma_aula', 2: 'emprestimo.mais_duas_aulas', 3: 'emprestimo.mais_tres_aulas' }
        : { 1: 'emprestimo.uma_aula', 2: 'emprestimo.duas_aulas', 3: 'emprestimo.tres_aulas' };
    const opcao = (valor: Escolha, icone: string, nome: string, ext: string, disabled = false) => (
        <button key={valor} type="button" className={cx('exportar-formato-btn', efetiva === valor && 'active')} data-aulas={valor}
            aria-pressed={efetiva === valor} disabled={disabled} onClick={() => prazo.escolher(valor)}>
            <Icone nome={icone} /> <span className="exportar-formato-nome">{t(nome)}</span> <span className="exportar-formato-ext">{ext}</span>
        </button>
    );
    return (
        <div className={cx('form-group prazo-aulas', modal && 'prazo-aulas--modal')} {...(!modal && { 'data-so-professor': '' })}>
            {!modal && <label id="prazo-aulas-rotulo">{t('emprestimo.devolver_ate')}</label>}
            <div className="exportar-formato-opcoes prazo-aulas-opcoes" role="group" {...rotulo}>
                {AULAS.map((n) => {
                    const fim = fins[n];
                    return opcao(n, `counter_${n}`, nomes[n], fim ? textoAte(fim, retirada) : '—', !prazo.carregando && !fim);
                })}
                {opcao('outro', 'schedule', 'emprestimo.outro_horario', outro ? textoAte(outro, retirada) : t('emprestimo.prazo_escolher'))}
            </div>
            <span className="campo-data prazo-aulas-outro mt-2" hidden={efetiva !== 'outro'}>
                <CampoData id={modal ? undefined : 'prazo-outro'} {...(modal ? { 'aria-label': t('emprestimo.outro_horario') } : rotulo)} refPicker={prazo.picker}
                    criar={(input) => criarDataHoraPicker(input, { minDate: prazo.minDate, maxDate: prazo.maxDate, estatico: modal, aoMudar: prazo.setOutro })} />
            </span>
            <span className="form-hint prazo-aulas-dica" role="status" hidden={!prazo.semAulas}>{prazo.semAulas ? t('emprestimo.prazo_sem_aulas') : ''}</span>
        </div>
    );
}
