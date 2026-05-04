const request = require('supertest');
const jwt = require('jsonwebtoken');

const mockKnexChain = {
    where: jest.fn().mockReturnThis(),
    first: jest.fn(),
    update: jest.fn(),
};

jest.mock('../src/database/db', () => ({
    get: jest.fn(),
    run: jest.fn(),
    all: jest.fn(),
    _knex: jest.fn(() => mockKnexChain),
    ready: Promise.resolve(),
}));

const db = require('../src/database/db');
const { createApp } = require('../src/app');

function authHeader(payload) {
    return `Bearer ${jwt.sign(payload, process.env.JWT_SECRET)}`;
}

describe('Tickets (concurrencia)', () => {
    beforeEach(() => {
        process.env.JWT_SECRET = 'test_secret';
        jest.clearAllMocks();
        mockKnexChain.where.mockReturnThis();
    });

    test('POST /api/tickets/validate: segundo intento falla si ya usado', async () => {
        const app = createApp();
        const token = authHeader({
            id: 10,
            username: 'cajero1',
            name: 'Cajero',
            role: 'cajero',
            terminal_name: 'Terminal Huancayo',
        });

        const activeTicket = {
            code: 'TKT-AAAA',
            status: 'active',
            departure_terminal: 'Terminal Huancayo',
            arrival_point_summary: 'Otra ciudad, Junín',
        };
        const usedTicket = {
            ...activeTicket,
            status: 'used',
            arrival_terminal: 'Terminal Huancayo',
        };

        mockKnexChain.first.mockResolvedValueOnce(activeTicket).mockResolvedValueOnce(usedTicket);
        mockKnexChain.update.mockResolvedValueOnce(1);

        const res1 = await request(app)
            .post('/api/tickets/validate')
            .set('Authorization', token)
            .send({ code: 'TKT-AAAA', arrival_terminal: 'Terminal Huancayo' });

        expect(res1.status).toBe(200);
        expect(res1.body.ticket.status).toBe('used');

        mockKnexChain.first.mockResolvedValueOnce(usedTicket);

        const res2 = await request(app)
            .post('/api/tickets/validate')
            .set('Authorization', token)
            .send({ code: 'TKT-AAAA', arrival_terminal: 'Terminal Huancayo' });

        expect(res2.status).toBe(400);
        expect(res2.body.message).toMatch(/ya fue usado/i);
    });
});
