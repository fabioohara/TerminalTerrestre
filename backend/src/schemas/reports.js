const { z } = require('zod');

const detailedReportQuery = z.object({
    startDate: z.string().trim().min(8).max(20).optional(),
    endDate: z.string().trim().min(8).max(20).optional(),
    terminal: z.string().trim().min(1).max(255).optional(),
    cashierId: z.coerce.number().int().positive().optional(),
    status: z.enum(['active', 'used', 'voided']).optional(),
});

const incomeAnalyticsQuery = z.object({
    preset: z.enum(['day', 'month', 'year', 'custom']).optional(),
    start: z.string().trim().min(8).max(20).optional(),
    end: z.string().trim().min(8).max(20).optional(),
});

module.exports = { detailedReportQuery, incomeAnalyticsQuery };

