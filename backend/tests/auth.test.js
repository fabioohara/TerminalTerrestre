const request = require('supertest');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

jest.mock('../src/database/db', () => ({
    get: jest.fn(),
    run: jest.fn(),
    all: jest.fn(),
    ready: Promise.resolve(),
}));

const db = require('../src/database/db');
const { createApp } = require('../src/app');

describe('Auth', () => {
    beforeEach(() => {
        process.env.JWT_SECRET = 'test_secret';
    });

    test('GET /health', async () => {
        const app = createApp();
        const res = await request(app).get('/health');
        expect(res.status).toBe(200);
        expect(res.body).toEqual({ ok: true });
    });

    test('POST /api/auth/login returns token and user', async () => {
        const app = createApp();
        const hashed = await bcrypt.hash('pass123', 10);

        db.get.mockImplementation((sql, params, cb) => {
            cb(null, {
                id: 1,
                name: 'Juan',
                username: 'juan',
                password: hashed,
                role: 'admin',
                status: 'active',
                terminal_id: null,
                terminal_name: null,
            });
        });
        db.run.mockImplementation((sql, params, cb) => cb && cb.call({ changes: 1, lastID: 1 }, null));

        const res = await request(app)
            .post('/api/auth/login')
            .send({ username: 'juan', password: 'pass123' });

        expect(res.status).toBe(200);
        expect(res.body.token).toBeTruthy();
        expect(res.body.user).toMatchObject({ id: 1, username: 'juan', role: 'admin', name: 'Juan' });

        const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET);
        expect(decoded).toMatchObject({
            id: 1,
            username: 'juan',
            role: 'admin',
            name: 'Juan',
            terminal_id: null,
            terminal_name: null,
        });
    });

    test('POST /api/auth/login validates body (zod)', async () => {
        const app = createApp();
        const res = await request(app)
            .post('/api/auth/login')
            .send({ username: '', password: '' });
        expect(res.status).toBe(400);
        expect(res.body.message).toMatch(/validation/i);
    });
});

