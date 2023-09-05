import { Theme, createTheme } from "@mui/material";
import shadows, { Shadows } from "@mui/material/styles/shadows";

export const theme: Theme = createTheme({
    palette: {
        primary: {
            light: '#83b83b',
            main: '#64a70b',
            dark: '#467407',
            contrastText: '#FFFFFF',
        },
        secondary: {
            main: '#5b6770',
            light: '#efeff1',
            dark: '#d8d9dd',
            contrastText: '#FFFFFF',
        },
        error: {
            main: '#F93030',
            light: '#EA425B',
        },
        text: {
            primary: '#2F2F2F',
            disabled: '#C6C6C6',
            secondary: '#6D6D6D',
        },
        info: {
            main: 'rgba(0, 0, 0, 0.38)',
        },
        success: {
            main: '#65D36E',
        },
        divider: '#E5E7EC',
        background: {
            default: '#fefefe',
        },
        mode: "light",
    },
    typography: {
        subtitle1: {
            fontSize: 14,
        },
        subtitle2: {
            fontSize: 12,
            lineHeight: '16px',
            letterSpacing: '0.4px',
        },
        body1: {
            fontSize: 16,
            lineHeight: '24px',
            letterSpacing: '.15px',
        },
        body2: {
            fontSize: 14,
            lineHeight: '20px',
            letterSpacing: 0.25,
        },
        h1: {
            fontWeight: 'bold',
            fontSize: '34px',
            lineHeight: '40px',
        },
        h2: {
            fontWeight: 500,
            fontSize: 34,
            lineHeight: '40px',
        },
        h3: {
            fontSize: 26,
            lineHeight: '32px',
            fontWeight: 500,
        },
        h4: {
            fontSize: 30,
            lineHeight: '32px',
            fontWeight: 500,
        },
        h5: {
            fontSize: '18px',
            lineHeight: '24px',
            fontWeight: 'bold',
        },
        h6: {
            fontSize: '16px',
            lineHeight: '20px',
            letterSpacing: '0.15px',
            fontWeight: 'bold'
        },
        caption: {
            fontWeight: 900,
            fontSize: '10px',
            lineHeight: '12px',
            letterSpacing: '.5px',
            textTransform: 'uppercase',
        },
        fontFamily: ['Roboto', 'sans-serif'].join(','),
    },
    shadows: [
        'none',
        '0px 2px 6px rgba(163, 171, 194, 0.4), 0px 5px 12px rgba(0, 20, 77, 0.08)',
        '0px 6px 18px rgba(0, 0, 0, 0.06)',
        '0px 2px 10px rgba(0, 0, 0, 0.08)',
        '6px 0px 6px rgba(0, 0, 0, 0.06)',
        '0px 33px 45px rgba(0, 0, 0, 0.15)',
        '0px 12px 6px rgba(0, 0, 0, 0.04)',
        '0px 2px 4px rgba(0, 0, 0, 0.25)',
        '0px 4px 10px rgba(163, 171, 194, 0.3), 0px 20px 48px rgba(0, 20, 77, 0.1)',
        ...shadows.slice(6),
    ] as Shadows,
});