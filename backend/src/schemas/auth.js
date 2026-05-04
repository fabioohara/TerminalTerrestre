const { z } = require('zod');

const loginBody = z.object({
    username: z.string().trim().min(1),
    password: z.string().min(1),
});

const setupBody = z.object({
    username: z.string().trim().min(1).optional(),
    name: z.string().trim().min(1).optional(),
    password: z.string().trim().min(10),
});

module.exports = { loginBody, setupBody };

