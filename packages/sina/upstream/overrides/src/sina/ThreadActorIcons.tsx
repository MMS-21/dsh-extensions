import React from 'react';
import { Box } from '@mui/material';

/** DSH thread actors. The bot repeats only while the native turn is running. */
export function ThreadUserIcon() {
    return <Box component="svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round" sx={{ width: 15, height: 15, display: 'block',
            '@media (prefers-reduced-motion: no-preference)': {
                '&:hover .head': { animation: 'sina-user-head .6s ease-in-out' },
                '&:hover .body': { animation: 'sina-user-body .6s ease-in-out' },
            },
            '@keyframes sina-user-head': { '35%': { transform: 'translateY(-2px)' }, '70%': { transform: 'translateY(.6px)' } },
            '@keyframes sina-user-body': { '35%': { transform: 'scaleY(.88)' }, '70%': { transform: 'scaleY(1.04)' } },
        }}>
        <path className="body" style={{ transformOrigin: '12px 21px' }} d="M20 21.0001C19.713 17.269 16.7289 14.3151 12.995 14.0662L12 13.9999C11.6446 14.0096 11.3134 14.0225 11.0008 14.0378C7.3 14.2192 4.28417 17.3057 4 21.0001" />
        <circle className="head" cx="12" cy="6.99988" r="4" />
    </Box>;
}

export function ThreadBotIcon({ running = false }: { running?: boolean }) {
    return <Box component="svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round" data-running={running || undefined}
        sx={{ width: 15, height: 15, display: 'block',
            '@media (prefers-reduced-motion: no-preference)': {
                '&[data-running] .eyes': { animation: 'sina-bot-eyes 1.4s ease-in-out infinite' },
                '&[data-running] .antenna': { animation: 'sina-bot-antenna 1.4s ease-in-out infinite' },
                '&[data-running] .left-ear': { animation: 'sina-bot-left 1.4s ease-in-out infinite' },
                '&[data-running] .right-ear': { animation: 'sina-bot-right 1.4s ease-in-out infinite' },
                '&:not([data-running]):hover .eyes': { animation: 'sina-bot-eyes .7s ease-in-out' },
                '&:not([data-running]):hover .antenna': { animation: 'sina-bot-antenna .7s ease-in-out' },
            },
            '@keyframes sina-bot-eyes': { '25%, 75%': { transform: 'scaleY(.1)' }, '0%, 50%, 100%': { transform: 'scaleY(1)' } },
            '@keyframes sina-bot-antenna': { '25%': { transform: 'rotate(-16deg)' }, '50%': { transform: 'rotate(12deg)' }, '75%': { transform: 'rotate(-7deg)' } },
            '@keyframes sina-bot-left': { '35%': { transform: 'translateX(-1.5px)' } },
            '@keyframes sina-bot-right': { '35%': { transform: 'translateX(1.5px)' } },
        }}>
        <path d="M13 7H11C8.19108 7 6.78661 7 5.77772 7.67412C5.34096 7.96596 4.96596 8.34096 4.67412 8.77772C4 9.78661 4 11.1911 4 14C4 16.8089 4 18.2134 4.67412 19.2223C4.96596 19.659 5.34096 20.034 5.77772 20.3259C6.78661 21 8.19108 21 11 21H13C15.8089 21 17.2134 21 18.2223 20.3259C18.659 20.034 19.034 19.659 19.3259 19.2223C20 18.2134 20 16.8089 20 14C20 11.1911 20 9.78661 19.3259 8.77772C19.034 8.34096 18.659 7.96596 18.2223 7.67412C17.2134 7 15.8089 7 13 7Z" />
        <path d="M10 17H14" />
        <path className="left-ear" d="M4 14H2" />
        <path className="right-ear" d="M22 14H20" />
        <g className="eyes" style={{ transformOrigin: '12px 12px' }}><path d="M15 11V13" /><path d="M9 11V13" /></g>
        <path className="antenna" style={{ transformOrigin: '12px 7px' }} d="M12 7C12 5.11438 12 4.17157 11.4142 3.58579C10.8284 3 9.88562 3 8 3" />
    </Box>;
}
