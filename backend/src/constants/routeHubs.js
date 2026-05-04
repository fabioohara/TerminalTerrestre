/**
 * Lógica de hubs Lima / Huancayo para validación de llegada y defaults de ruta.
 */

const HUB_TERMINAL_NAMES = {
    lima: 'Terminal Lima',
    huancayo: 'Terminal Huancayo',
};

function norm(s) {
    return String(s || '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, ' ');
}

/** Detecta si el nombre de terminal de salida es Lima o Huancayo */
function hubKeyFromDepartureTerminal(departureTerminalName) {
    const d = norm(departureTerminalName);
    if (d.includes('huancayo')) return 'huancayo';
    if (d.includes('lima')) return 'lima';
    return null;
}

function oppositeHubKey(key) {
    if (key === 'lima') return 'huancayo';
    if (key === 'huancayo') return 'lima';
    return null;
}

/** ¿El resumen del punto de llegada sugiere la ciudad del hub destino? */
function arrivalSummarySuggestsHubCity(arrivalPointSummary, cityKey) {
    const s = norm(arrivalPointSummary);
    if (!s) return false;
    if (cityKey === 'lima') return s.includes('lima');
    if (cityKey === 'huancayo') return s.includes('huancayo');
    return false;
}

/**
 * Terminal donde debe validar un cajero según reglas de negocio:
 * - Si el viaje es “al otro hub” (p. ej. salida Huancayo y llegada relacionada con Lima) → validar en Terminal Lima.
 * - Si el punto de llegada no es el hub opuesto → validar en la misma terminal de salida del ticket.
 * @returns {string|null} nombre de terminal esperado, o null si no aplica regla (compatibilidad)
 */
function expectedCashierTerminalForValidation(ticket) {
    const depKey = hubKeyFromDepartureTerminal(ticket.departure_terminal);
    if (!depKey) return null;
    const opp = oppositeHubKey(depKey);
    const summary = ticket.arrival_point_summary || '';
    if (arrivalSummarySuggestsHubCity(summary, opp)) {
        return HUB_TERMINAL_NAMES[opp];
    }
    return ticket.departure_terminal;
}

function terminalsMatch(a, b) {
    return norm(a) === norm(b);
}

module.exports = {
    HUB_TERMINAL_NAMES,
    hubKeyFromDepartureTerminal,
    oppositeHubKey,
    arrivalSummarySuggestsHubCity,
    expectedCashierTerminalForValidation,
    terminalsMatch,
    norm,
};
