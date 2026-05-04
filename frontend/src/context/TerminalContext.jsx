import React, { createContext, useState, useContext, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext';

const TerminalContext = createContext(null);

export const TerminalProvider = ({ children }) => {
    const { isAuthenticated, user } = useAuth();
    const [terminals, setTerminals] = useState([]);
    const [activeTerminal, setActiveTerminal] = useState(null);

    useEffect(() => {
        if (!isAuthenticated || !user) {
            setTerminals([]);
            setActiveTerminal(null);
            return;
        }

        api.get('/terminals')
            .then((res) => {
                const list = res.data || [];
                setTerminals(list);

                if (user.role === 'cajero' && user.terminal_id) {
                    const assigned = list.find((t) => Number(t.id) === Number(user.terminal_id));
                    if (assigned) {
                        setActiveTerminal(assigned);
                        localStorage.setItem('activeTerminal', JSON.stringify(assigned));
                    } else {
                        setActiveTerminal(null);
                    }
                } else {
                    setActiveTerminal(null);
                    localStorage.removeItem('activeTerminal');
                }
            })
            .catch(() => {
                setTerminals([]);
                setActiveTerminal(null);
            });
    }, [isAuthenticated, user?.id, user?.role, user?.terminal_id]);

    /** Solo administrador puede cambiar terminal (p. ej. en Emitir ticket) */
    const selectTerminal = (terminal) => {
        if (user?.role !== 'admin') return;
        setActiveTerminal(terminal);
        if (terminal) localStorage.setItem('activeTerminal', JSON.stringify(terminal));
        else localStorage.removeItem('activeTerminal');
    };

    return (
        <TerminalContext.Provider value={{ terminals, activeTerminal, selectTerminal }}>
            {children}
        </TerminalContext.Provider>
    );
};

export const useTerminal = () => useContext(TerminalContext);
