const { z } = require('zod');

function formatZodError(error) {
    return error.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message,
    }));
}

function validate({ body, query, params }) {
    return (req, res, next) => {
        try {
            if (body) req.body = body.parse(req.body);
            if (query) req.query = query.parse(req.query);
            if (params) req.params = params.parse(req.params);
            next();
        } catch (err) {
            if (err instanceof z.ZodError) {
                return res.status(400).json({
                    message: 'Validation error',
                    issues: formatZodError(err),
                });
            }
            next(err);
        }
    };
}

module.exports = { validate };

