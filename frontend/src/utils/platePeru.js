/**
 * Placa vehicular Perú (formato alfanumérico mixto): 3 caracteres + guión + 3 caracteres.
 * Cada carácter es letra o dígito. Ej.: A3W-XU5, ABC-123
 */

export function stripPlateAlnum(raw) {
    return String(raw || '')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '');
}

/** Valor canónico para API/BD: XXX-XXX o null si no es válida completa */
export function normalizePeruPlate(raw) {
    const s = stripPlateAlnum(raw);
    if (s.length !== 6) return null;
    if (!/^[A-Z0-9]{6}$/.test(s)) return null;
    return `${s.slice(0, 3)}-${s.slice(3)}`;
}

export function isValidPeruPlate(raw) {
    return normalizePeruPlate(raw) !== null;
}

/** Muestra en UI con guión */
export function formatPlateDisplay(raw) {
    const s = stripPlateAlnum(raw).slice(0, 6);
    if (!s.length) return '';
    if (s.length <= 3) return s;
    return `${s.slice(0, 3)}-${s.slice(3)}`;
}

/** Input mientras escribe (máx. 6 alfanuméricos + guión automático) */
export function formatPlateAsTyping(raw) {
    const s = stripPlateAlnum(raw).slice(0, 6);
    if (s.length <= 3) return s;
    return `${s.slice(0, 3)}-${s.slice(3)}`;
}

export function platesAlnumEqual(a, b) {
    return stripPlateAlnum(a) === stripPlateAlnum(b) && stripPlateAlnum(a).length === 6;
}
