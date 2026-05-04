/**
 * Placa Perú alfanumérica mixta: 3 caracteres (A-Z/0-9) + guión + 3 caracteres. Ej.: A3W-XU5
 */

function stripPlateAlnum(raw) {
    return String(raw || '')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '');
}

/** XXX-XXX o null */
function canonicalizePlate(input) {
    const s = stripPlateAlnum(input);
    if (s.length !== 6) return null;
    if (!/^[A-Z0-9]{6}$/.test(s)) return null;
    return `${s.slice(0, 3)}-${s.slice(3)}`;
}

/** Comparar placas ignorando guiones y espacios (MySQL / PostgreSQL) */
function plateEqualsNormalizedSql(columnExpr = 'plate') {
    return `REPLACE(REPLACE(UPPER(TRIM(${columnExpr})), '-', ''), ' ', '')`;
}

module.exports = {
    stripPlateAlnum,
    canonicalizePlate,
    plateEqualsNormalizedSql,
};
