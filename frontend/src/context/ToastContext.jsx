import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import './ToastContext.css';

let idSeq = 0;

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);
    const timers = useRef(new Map());

    const dismiss = useCallback((id) => {
        const t = timers.current.get(id);
        if (t) {
            clearTimeout(t);
            timers.current.delete(id);
        }
        setToasts((prev) => prev.filter((x) => x.id !== id));
    }, []);

    const push = useCallback(
        (message, variant = 'info', duration = 4800) => {
            const id = ++idSeq;
            const text = String(message || '').trim();
            if (!text) return;
            setToasts((prev) => [...prev.slice(-6), { id, message: text, variant }]);
            if (duration > 0) {
                const tid = setTimeout(() => dismiss(id), duration);
                timers.current.set(id, tid);
            }
            return id;
        },
        [dismiss],
    );

    const api = useMemo(
        () => ({
            success: (msg, opts) => push(msg, 'success', opts?.duration ?? 4800),
            error: (msg, opts) => push(msg, 'error', opts?.duration ?? 6500),
            info: (msg, opts) => push(msg, 'info', opts?.duration ?? 4800),
            dismiss,
        }),
        [push, dismiss],
    );

    return (
        <ToastContext.Provider value={api}>
            {children}
            {createPortal(
                <div className="toast-stack" aria-live="polite" aria-relevant="additions text">
                    {toasts.map((t) => (
                        <div key={t.id} className={`toast toast--${t.variant}`} role="status">
                            <span className="toast__text">{t.message}</span>
                            <button
                                type="button"
                                className="toast__close"
                                onClick={() => dismiss(t.id)}
                                aria-label="Cerrar aviso"
                            >
                                <X size={16} strokeWidth={2.5} />
                            </button>
                        </div>
                    ))}
                </div>,
                document.body,
            )}
        </ToastContext.Provider>
    );
}

export function useToast() {
    const ctx = useContext(ToastContext);
    if (!ctx) {
        throw new Error('useToast debe usarse dentro de ToastProvider');
    }
    return ctx;
}
