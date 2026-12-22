import type { ReactNode } from 'react';

function Bandeira({ clip, children }: { clip: string; children: ReactNode }) {
    return (
        <svg viewBox="0 0 24 24" role="img" aria-hidden="true" focusable="false">
            <clipPath id={clip}><rect width="24" height="24" rx="4" /></clipPath>
            <g clipPath={`url(#${clip})`}>{children}</g>
        </svg>
    );
}

const pontos = (lista: number[][], raio: string) => lista.map(([x, y]) => <circle key={`${x} ${y}`} cx={x} cy={y} r={raio} />);

export function BandeiraBrasil() {
    return (
        <Bandeira clip="flag-br-clip">
            <rect width="24" height="24" fill="#009C3B" />
            <path d="M12 4.2 22.1 12 12 19.8 1.9 12Z" fill="#FFDF00" />
            <circle cx="12" cy="12" r="4.2" fill="#002776" />
            <path d="M7.8 10.8c2.6-.4 6.2.1 10.4 1.8" fill="none" stroke="#FFFFFF" strokeWidth="1.05" />
            <g fill="#FFFFFF">
                {pontos([[10.1, 9.5], [12.1, 8.3], [14.5, 9.3], [9.3, 12.9], [11.5, 14.6], [14.1, 13.9], [15.8, 11.3]], '0.35')}
            </g>
        </Bandeira>
    );
}

const ESTRELAS = [1.1, 2.2, 3.3, 4.4].flatMap((y, linha) =>
    (linha % 2 ? [2.25, 3.95, 5.65, 7.35, 9.05] : [1.4, 3.1, 4.8, 6.5, 8.2, 9.9]).map((x) => [x, y]));

export function BandeiraEua() {
    return (
        <Bandeira clip="flag-us-clip">
            <rect width="24" height="24" fill="#FFFFFF" />
            <g fill="#B22234">
                {[0, 3.692, 7.385, 11.077, 14.769, 18.462, 22.154].map((y) => <rect key={y} y={y} width="24" height="1.846" />)}
            </g>
            <rect width="10.8" height="8.8" fill="#3C3B6E" />
            <g fill="#FFFFFF">{pontos(ESTRELAS, '0.33')}</g>
        </Bandeira>
    );
}
