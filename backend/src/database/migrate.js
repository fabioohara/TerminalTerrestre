/**
 * Migraciones incrementales sobre el esquema Knex existente.
 * @param {import('knex').Knex} kx
 */
async function ensureMigrations(kx) {
    if (await kx.schema.hasTable('users') && !(await kx.schema.hasColumn('users', 'terminal_id'))) {
        await kx.schema.alterTable('users', (t) => {
            t.integer('terminal_id').unsigned().nullable().references('id').inTable('terminals').onDelete('SET NULL');
        });
    }

    if (await kx.schema.hasTable('drivers') && !(await kx.schema.hasColumn('drivers', 'dni'))) {
        await kx.schema.alterTable('drivers', (t) => {
            t.string('dni', 20).nullable();
        });
    }

    if (await kx.schema.hasTable('vehicles') && !(await kx.schema.hasColumn('vehicles', 'seat_count'))) {
        await kx.schema.alterTable('vehicles', (t) => {
            t.integer('seat_count').unsigned().nullable();
        });
    }

    if (!(await kx.schema.hasTable('arrival_points'))) {
        await kx.schema.createTable('arrival_points', (t) => {
            t.increments('id').primary();
            t.string('place_name', 255).notNullable();
            t.string('department', 120).notNullable();
            t.string('address', 500).nullable();
            t.integer('linked_terminal_id').unsigned().nullable().references('id').inTable('terminals').onDelete('SET NULL');
        });
    }

    if (await kx.schema.hasTable('arrival_points') && !(await kx.schema.hasColumn('arrival_points', 'linked_terminal_id'))) {
        await kx.schema.alterTable('arrival_points', (t) => {
            t.integer('linked_terminal_id').unsigned().nullable().references('id').inTable('terminals').onDelete('SET NULL');
        });
    }

    if (!(await kx.schema.hasTable('app_sequences'))) {
        await kx.schema.createTable('app_sequences', (t) => {
            t.string('name', 50).primary();
            t.bigInteger('value').notNullable().defaultTo(0);
        });
        await kx('app_sequences').insert({ name: 'ticket_correlative', value: 0 });
    }

    if (await kx.schema.hasTable('tickets')) {
        if (!(await kx.schema.hasColumn('tickets', 'correlative_number'))) {
            await kx.schema.alterTable('tickets', (t) => {
                t.integer('correlative_number').unsigned().nullable();
            });
            await kx.raw('UPDATE tickets SET correlative_number = id WHERE correlative_number IS NULL');
            const maxRow = await kx('tickets').max('correlative_number as m').first();
            const maxCorr = Number(maxRow?.m ?? maxRow?.max ?? 0);
            const seqRow = await kx('app_sequences').where('name', 'ticket_correlative').first();
            if (seqRow) {
                await kx('app_sequences').where('name', 'ticket_correlative').update({ value: Math.max(maxCorr, Number(seqRow.value) || 0) });
            }
        }
        if (!(await kx.schema.hasColumn('tickets', 'arrival_point_id'))) {
            await kx.schema.alterTable('tickets', (t) => {
                t.integer('arrival_point_id').unsigned().nullable().references('id').inTable('arrival_points').onDelete('SET NULL');
            });
        }
        if (!(await kx.schema.hasColumn('tickets', 'arrival_point_summary'))) {
            await kx.schema.alterTable('tickets', (t) => {
                t.string('arrival_point_summary', 500).nullable();
            });
        }
        if (!(await kx.schema.hasColumn('tickets', 'driver_id'))) {
            await kx.schema.alterTable('tickets', (t) => {
                t.integer('driver_id').unsigned().nullable().references('id').inTable('drivers').onDelete('SET NULL');
            });
        }
    }

    if (!(await kx.schema.hasTable('fare_rates'))) {
        await kx.schema.createTable('fare_rates', (t) => {
            t.increments('id').primary();
            t.integer('departure_terminal_id').unsigned().notNullable().references('id').inTable('terminals').onDelete('CASCADE');
            t.integer('arrival_point_id').unsigned().nullable().references('id').inTable('arrival_points').onDelete('CASCADE');
            t.boolean('is_formal').notNullable();
            t.integer('passenger_min').unsigned().notNullable();
            t.integer('passenger_max').unsigned().notNullable();
            t.decimal('amount', 10, 2).notNullable();
            t.timestamp('created_at').notNullable().defaultTo(kx.fn.now());
        });
        await kx.schema.alterTable('fare_rates', (t) => {
            t.index(['departure_terminal_id']);
            t.index(['arrival_point_id']);
        });

        const lima = await kx('terminals').where({ name: 'Terminal Lima' }).first();
        const huancayo = await kx('terminals').where({ name: 'Terminal Huancayo' }).first();
        const rows = [];
        const pushTiers = (departure_terminal_id, is_formal, tiers) => {
            for (const [passenger_min, passenger_max, amount] of tiers) {
                rows.push({
                    departure_terminal_id,
                    arrival_point_id: null,
                    is_formal,
                    passenger_min,
                    passenger_max,
                    amount,
                });
            }
        };
        if (lima) {
            pushTiers(lima.id, true, [
                [1, 1, 20],
                [2, 4, 38],
                [5, 6, 50],
                [7, 7, 58],
            ]);
            pushTiers(lima.id, false, [
                [1, 1, 20],
                [2, 4, 43],
                [5, 6, 55],
                [7, 7, 60],
            ]);
        }
        if (huancayo) {
            pushTiers(huancayo.id, true, [
                [1, 1, 20],
                [2, 4, 35],
                [5, 6, 45],
                [7, 7, 55],
            ]);
        }
        if (rows.length) await kx('fare_rates').insert(rows);
    }

    if (await kx.schema.hasTable('arrival_points') && !(await kx.schema.hasColumn('arrival_points', 'is_system_base'))) {
        await kx.schema.alterTable('arrival_points', (t) => {
            t.boolean('is_system_base').notNullable().defaultTo(false);
        });
        const limaT = await kx('terminals').where({ name: 'Terminal Lima' }).first();
        const huanT = await kx('terminals').where({ name: 'Terminal Huancayo' }).first();
        const hubIds = [limaT?.id, huanT?.id].filter((id) => id != null);
        if (hubIds.length) {
            await kx('arrival_points').whereIn('linked_terminal_id', hubIds).update({ is_system_base: true });
        }
    }

    if (await kx.schema.hasTable('tickets') && !(await kx.schema.hasColumn('tickets', 'pago_llamador'))) {
        await kx.schema.alterTable('tickets', (t) => {
            t.string('pago_llamador', 255).nullable();
        });
    }
}

module.exports = { ensureMigrations };
