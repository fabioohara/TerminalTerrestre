const { z } = require('zod');

const createFareRateBody = z.object({
    departure_terminal_id: z.coerce.number().int().positive(),
    arrival_point_id: z.coerce.number().int().positive().optional().nullable(),
    is_formal: z.coerce.boolean(),
    passenger_min: z.coerce.number().int().min(1).max(200),
    passenger_max: z.coerce.number().int().min(1).max(200),
    amount: z.coerce.number().min(0).max(9999999),
});

const updateFareRateBody = createFareRateBody.partial();

const computeFareBody = z.object({
    departure_terminal: z.string().trim().min(1).max(255).optional().nullable(),
    arrival_point_id: z.coerce.number().int().positive(),
    passengers: z.coerce.number().int().min(0).max(200),
    plate: z.string().trim().min(3).max(20),
});

module.exports = {
    createFareRateBody,
    updateFareRateBody,
    computeFareBody,
};
