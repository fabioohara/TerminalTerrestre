import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'theme';

/** Misma lógica que el script en index.html (evita parpadeo al cargar). */
export function getInitialTheme() {
    try {
        const t = localStorage.getItem(STORAGE_KEY);
        if (t === 'light' || t === 'dark') return t;
    } catch {
        /* ignore */
    }
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: light)').matches) {
        return 'light';
    }
    return 'dark';
}

function applyDomTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
}

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
    const [theme, setThemeState] = useState(getInitialTheme);

    useEffect(() => {
        applyDomTheme(theme);
        try {
            localStorage.setItem(STORAGE_KEY, theme);
        } catch {
            /* ignore */
        }
    }, [theme]);

    const toggleTheme = () => setThemeState((t) => (t === 'dark' ? 'light' : 'dark'));
    const setTheme = (t) => {
        if (t === 'light' || t === 'dark') setThemeState(t);
    };

    const value = useMemo(() => ({ theme, toggleTheme, setTheme }), [theme]);
    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
    const ctx = useContext(ThemeContext);
    if (!ctx) {
        throw new Error('useTheme debe usarse dentro de ThemeProvider');
    }
    return ctx;
}
