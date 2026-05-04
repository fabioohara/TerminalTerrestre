/**
 * Terminales opuestas y punto de llegada para ruta «terminal ↔ terminal».
 * Para destinos que no son un terminal del catálogo, usar modo «Otro punto de llegada» en el panel.
 */

function norm(s) {
    return String(s || '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, ' ');
}

/**
 * Terminal del catálogo opuesta a la de salida.
 * Con exactamente 2 terminales: siempre es la otra fila (no depende del nombre).
 * Con más de 2: heurística Lima / Huancayo por nombre y ciudad.
 */
export function getOppositeTerminal(depTerminal, allTerminals) {
    if (!depTerminal || !allTerminals?.length) return null;
    const list = [...allTerminals];
    if (list.length === 2) {
        return list.find((t) => Number(t.id) !== Number(depTerminal.id)) || null;
    }
    const b = norm(`${depTerminal.name} ${depTerminal.city}`);
    if (b.includes('huancayo')) {
        return list.find((t) => norm(`${t.name} ${t.city}`).includes('lima')) || null;
    }
    if (b.includes('lima')) {
        return list.find((t) => norm(`${t.name} ${t.city}`).includes('huancayo')) || null;
    }
    return null;
}

/** true si el punto tiene terminal vinculada (solo para ruta «Terminal a terminal»). */
export function arrivalPointHasLinkedTerminal(p) {
    if (!p || p.linked_terminal_id == null) return false;
    const n = Number(p.linked_terminal_id);
    return Number.isFinite(n) && n > 0;
}

/** Puntuación: punto de llegada vs un terminal destino concreto (sin adivinar por ciudad de salida). */
function scoreArrivalPointForTerminal(point, targetTerminal) {
    if (!targetTerminal) return 0;
    const s = norm(`${point.place_name} ${point.department}`);
    const tname = norm(targetTerminal.name);
    const tcity = norm(targetTerminal.city);
    if (!s || !tcity) return 0;
    if (tname.length > 4 && s.includes(tname)) return 100;
    if (s.includes('terminal') && s.includes(tcity)) return 85;
    if (point.place_name && norm(point.place_name) === tcity) return 75;
    if (s.includes(tcity)) return 55;
    return 0;
}

/**
 * Punto de llegada para ruta «Terminal a terminal»: siempre el terminal **opuesto** del catálogo.
 * 1) Punto con `linked_terminal_id` = id del terminal opuesto (recomendado en admin).
 * 2) Si no hay vínculo, mejor coincidencia textual solo contra ese terminal opuesto (umbral 55).
 * No usa fallback por “ciudad contraria” a la salida (evita confundir con rutas del dueño u otros destinos).
 */
export function arrivalPointIdTerminalToTerminal(depTerminal, arrivalPoints, allTerminals = []) {
    if (!depTerminal || !arrivalPoints?.length) return '';

    const opposite = getOppositeTerminal(depTerminal, allTerminals);
    if (!opposite) return '';

    const oid = Number(opposite.id);
    const linked = arrivalPoints.filter((p) => p.linked_terminal_id != null && Number(p.linked_terminal_id) === oid);
    if (linked.length === 1) return String(linked[0].id);
    if (linked.length > 1) {
        const sorted = [...linked].sort((a, b) => Number(a.id) - Number(b.id));
        return String(sorted[0].id);
    }

    let best = null;
    let bestScore = 0;
    for (const p of arrivalPoints) {
        const sc = scoreArrivalPointForTerminal(p, opposite);
        if (sc > bestScore) {
            bestScore = sc;
            best = p;
        }
    }
    if (best && bestScore >= 55) return String(best.id);

    return '';
}

/**
 * @deprecated Usar `arrivalPointIdTerminalToTerminal` para el modo hub; este helper mantiene compatibilidad
 * sugiriendo un punto (incluye fallback por ciudad) cuando no hay terminal opuesto explícito.
 */
export function defaultArrivalPointIdForTerminal(depTerminal, arrivalPoints, allTerminals = []) {
    const strict = arrivalPointIdTerminalToTerminal(depTerminal, arrivalPoints, allTerminals);
    if (strict) return strict;

    const blob = norm(`${depTerminal.name} ${depTerminal.city}`);
    const want = blob.includes('huancayo') ? 'lima' : blob.includes('lima') ? 'huancayo' : null;
    if (!want) return '';
    const hit = arrivalPoints.find((p) => norm(`${p.place_name} ${p.department}`).includes(want));
    return hit ? String(hit.id) : '';
}
