import type { Config } from 'tailwindcss';
import { tokens } from './tokens';

export const kryptonPreset = {
    theme: {
        extend: {
            colors: {
                ...tokens.colors,
            },
            spacing: {
                ...tokens.spacing,
            },
            borderRadius: {
                ...tokens.radius,
            },
            fontFamily: {
                ...tokens.typography.fontFamily,
            },
            fontSize: {
                ...tokens.typography.size,
            },
        },
    },
    plugins: [],
} satisfies Config;
