const { z } = require('zod');

/** Acepta id numérico o string desde el formulario; vacío → null (sin terminal vinculada). */
const linkedTerminalIdSchema = z.preprocess((v) => {
    if (v === '' || v === undefined || v === null) return null;
    const n = typeof v === 'number' ? v : Number(String(v).trim());
    if (!Number.isFinite(n) || n <= 0) return null;
    return Math.trunc(n);
}, z.union([z.number().int().positive(), z.null()]).optional());

const createArrivalPointBody = z.object({
    place_name: z.string().trim().min(1).max(255),
    department: z.string().trim().min(1).max(120),
    address: z.string().trim().max(500).optional().nullable(),
    linked_terminal_id: linkedTerminalIdSchema,
});

const updateArrivalPointBody = createArrivalPointBody;

module.exports = { createArrivalPointBody, updateArrivalPointBody };
