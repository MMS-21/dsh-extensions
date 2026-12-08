import React from 'react';
import { Box } from '@mui/material';

const dots = [[7.5, 7.5], [18.5, 5.5], [11.5, 11.5], [7.5, 16.5], [17.5, 14.5]];

export function SinaThreadIcon({ kind }: { kind: 'chart' | 'table' | 'app' }) {
    return <Box component="svg" aria-hidden="true" width={14} height={14} viewBox="0 0 24 24"
        fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
        data-sina-thread-icon={kind} sx={{
            display: 'block', flexShrink: 0,
            color: { chart: '#43bfae', table: '#609ff4', app: '#ad83ec' }[kind],
            '& [data-motion]': { transformBox: 'fill-box', transformOrigin: 'center' },
            '@media (prefers-reduced-motion: no-preference)': {
                '&:hover [data-motion="dot"]': { animation: 'sina-dot 550ms ease-in-out both' },
                '&:hover [data-motion="row"]': { animation: 'sina-row 500ms ease-in-out' },
                '&:hover [data-motion="column"]': { animation: 'sina-column 600ms 250ms ease-in-out' },
                '&:hover [data-motion="window"]': { animation: 'sina-window 600ms ease-in-out' },
                '&:hover [data-motion="divider"]': { animation: 'sina-divider 400ms ease-in-out both' },
                '@keyframes sina-dot': { '35%': { transform: 'translateY(-1.5px) scale(1.5)' }, '70%': { transform: 'translateY(.4px) scale(.95)' } },
                '@keyframes sina-row': { '50%': { transform: 'translateY(var(--sina-row-offset))' } },
                '@keyframes sina-column': { '40%': { transform: 'translateX(2.5px)' }, '75%': { transform: 'translateX(-1.2px)' } },
                '@keyframes sina-window': { '30%': { transform: 'scale(.93)' }, '70%': { transform: 'scale(1.03)' } },
                '@keyframes sina-divider': { '50%': { transform: 'scaleY(.3)' } },
            },
        }}>
        {kind === 'chart' && <>
            {dots.map(([x, y], index) => <circle key={x + ':' + y} cx={x} cy={y} r=".5" fill="currentColor"
                data-motion="dot" style={{ animationDelay: index * 80 + 'ms' }} />)}
            <path d="M3 3v16a2 2 0 0 0 2 2h16" />
        </>}
        {kind === 'table' && <>
            <path d="M12 3v18" data-motion="column" />
            <rect width="18" height="18" x="3" y="3" rx="2" />
            <path d="M3 9h18" data-motion="row" style={{ '--sina-row-offset': '-1.5px' } as React.CSSProperties} />
            <path d="M3 15h18" data-motion="row" style={{ '--sina-row-offset': '1.5px' } as React.CSSProperties} />
        </>}
        {kind === 'app' && <g data-motion="window">
            <rect x="2" y="4" width="20" height="16" rx="2" />
            <path d="M2 8h20" />
            <path d="M6 4v4" data-motion="divider" style={{ animationDelay: '150ms' }} />
            <path d="M10 4v4" data-motion="divider" style={{ animationDelay: '250ms' }} />
        </g>}
    </Box>;
}
