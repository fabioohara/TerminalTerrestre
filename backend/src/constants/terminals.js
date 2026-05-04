/**
 * Terminales sembradas por defecto (db.js). No deben eliminarse desde la API.
 */
const SYSTEM_DEFAULT_TERMINAL_NAMES = Object.freeze(['Terminal Lima', 'Terminal Huancayo']);

function isSystemDefaultTerminal(name) {
    if (!name || typeof name !== 'string') return false;
    return SYSTEM_DEFAULT_TERMINAL_NAMES.includes(name.trim());
}

module.exports = { SYSTEM_DEFAULT_TERMINAL_NAMES, isSystemDefaultTerminal };
