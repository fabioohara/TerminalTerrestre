const { z } = require('zod');

/** Evita que "" en JSON falle la coerción a número (cajero2 / terminal no enviada). */
const terminalIdField = z.preprocess((v) => {
    if (v === '' || v === undefined) return null;
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : null;
}, z.number().int().positive().nullable().optional());

const createUserBody = z
    .object({
        name: z.string().trim().min(1).max(255),
        username: z.string().trim().min(1).max(255),
        password: z.string().trim().min(6).max(255),
        role: z.enum(['admin', 'cajero', 'contador']),
        terminal_id: terminalIdField,
    })
    .refine((d) => d.role !== 'cajero' || d.terminal_id != null, {
        message: 'El cajero debe tener una terminal asignada',
        path: ['terminal_id'],
    });

const updateUserBody = z
    .object({
        name: z.string().trim().min(1).max(255),
        username: z.string().trim().min(1).max(255),
        password: z.union([z.string().trim().min(6).max(255), z.literal('')]).optional().nullable(),
        role: z.enum(['admin', 'cajero', 'contador']),
        terminal_id: terminalIdField,
    })
    .refine((d) => d.role !== 'cajero' || d.terminal_id != null, {
        message: 'El cajero debe tener una terminal asignada',
        path: ['terminal_id'],
    });

module.exports = { createUserBody, updateUserBody };

