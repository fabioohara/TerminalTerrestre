const { z } = require('zod');

const ticketCodeParam = z.object({
    code: z.string().trim().min(1).max(50),
});

const createTicketBody = z.object({
    plate: z.string().trim().min(3).max(20),
    company: z.string().trim().max(255).optional().nullable(),
    driver_name: z.string().trim().min(1).max(255),
    driver_nickname: z.string().trim().max(255).optional().nullable(),
    vehicle_type: z.string().trim().max(50).optional().nullable(),
    passengers: z.coerce.number().int().min(0).max(200).optional().nullable(),
    departure_terminal: z.string().trim().min(1).max(255).optional().nullable(),
    departure_date: z.string().trim().min(8).max(20),
    departure_time: z.string().trim().min(3).max(20),
    /** Monto ingresado manualmente en caja (soles). */
    amount_charged: z.coerce.number().positive().max(9999999),
    /** Texto libre para impresión (quién pagó el llamador); opcional. */
    pago_llamador: z.string().trim().max(255).optional().nullable(),
    arrival_point_id: z.coerce.number().int().positive(),
    driver_id: z.coerce.number().int().positive().optional().nullable(),
});

const validateTicketBody = z.object({
    code: z.string().trim().min(1).max(50),
    arrival_terminal: z.string().trim().max(255).optional().nullable(),
});

const voidTicketBody = z.object({
    code: z.string().trim().min(1).max(50),
    void_reason: z.string().trim().max(2000).optional().nullable(),
});

module.exports = {
    ticketCodeParam,
    createTicketBody,
    validateTicketBody,
    voidTicketBody,
};

