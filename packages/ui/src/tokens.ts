export const tokens = {
    colors: {
        bg: '#000000',
        surface: '#1C1C1E',
        border: '#38383A',
        text: {
            primary: '#F5F5F7',
            secondary: '#86868B',
            tertiary: '#56565C',
        },
        status: {
            optimal: '#34C759', // Mint
            good: '#30D158', // iOS Green
            warning: '#FF9F0A', // Amber
            critical: '#FF453A', // iOS Red
            neutral: '#0A84FF', // iOS Blue
        }
    },
    spacing: {
        base: 4,
        xs: '4px',
        sm: '8px',
        md: '16px',
        lg: '24px',
        xl: '32px',
        xxl: '48px',
    },
    radius: {
        sm: '8px',
        md: '12px',
        lg: '16px', // Standard card radius
        full: '9999px',
    },
    typography: {
        fontFamily: {
            sans: "'SF Pro Display', -apple-system, BlinkMacSystemFont, 'Inter', sans-serif",
            mono: "'SF Mono', 'JetBrains Mono', monospace",
        },
        size: {
            xs: '12px',
            sm: '14px',
            base: '16px',
            lg: '20px',
            xl: '24px',
            hero: '32px',
        },
        weight: {
            regular: 400,
            medium: 500,
            semibold: 600,
            bold: 700,
        }
    }
} as const;
