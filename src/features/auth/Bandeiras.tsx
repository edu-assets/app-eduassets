const RAIZ = { className: 'flag', viewBox: '0 0 24 24', width: 22, height: 22, 'aria-hidden': true, focusable: false } as const;

export function BandeiraBrasil() {
    return (
        <svg {...RAIZ}>
            <defs><clipPath id="login-flag-br"><circle cx="12" cy="12" r="12" /></clipPath></defs>
            <g clipPath="url(#login-flag-br)">
                <rect width="24" height="24" fill="#009C3B" />
                <polygon points="12,3.6 21.4,12 12,20.4 2.6,12" fill="#FFDF00" />
                <circle cx="12" cy="12" r="4.6" fill="#002776" />
                <path d="M7.7 11.2c2.8-1 5.8-.6 8.6 1.4" stroke="#fff" strokeWidth="1" fill="none" />
            </g>
        </svg>
    );
}

export function BandeiraEstadosUnidos() {
    return (
        <svg {...RAIZ}>
            <defs><clipPath id="login-flag-us"><circle cx="12" cy="12" r="12" /></clipPath></defs>
            <g clipPath="url(#login-flag-us)">
                <rect width="24" height="24" fill="#fff" />
                {['0', '3.692', '7.384', '11.076', '14.768', '18.46', '22.152'].map((y) => <rect key={y} y={y} width="24" height="1.846" fill="#B22234" />)}
                <rect width="11" height="12.9" fill="#3C3B6E" />
                {['2.6', '6.2', '9.8'].flatMap((cy) => ['2.4', '5.5', '8.6'].map((cx) => <circle key={cx + cy} cx={cx} cy={cy} r=".55" fill="#fff" />))}
            </g>
        </svg>
    );
}
