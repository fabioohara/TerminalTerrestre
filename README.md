# Sistema de control de salidas — Terminal terrestre

Aplicación web para registrar salidas de vehículos, emitir tickets con código y QR, validar llegadas en otro terminal y consultar reportes. Pensada para operación entre terminales (por ejemplo Lima y Huancayo).

**Documentación funcional:** [Requerimientos/DocumentoDeRequerimientos.md](Requerimientos/DocumentoDeRequerimientos.md)

---

## Requisitos

| Componente | Versión / notas |
|------------|------------------|
| Node.js | 20 o superior |
| Base de datos | MySQL **o** PostgreSQL (vacía o con esquema según indiques abajo) |

---

## Estructura del repositorio

```
TerminalTerrestre/
├── backend/          # API Express (Node)
├── frontend/         # SPA React + Vite
├── database/         # init.sql (referencia / primer despliegue)
└── Requerimientos/   # documento de requerimientos (Markdown)
```

En **producción**, el backend puede servir el build estático del frontend (`frontend/dist`) en el mismo dominio, de modo que las peticiones del navegador vayan a `/api/...` sin configurar CORS adicional.

---

## Instalación en local

### 1. Base de datos

1. Crea una base de datos vacía.
2. Opcional: ejecuta el script SQL para crear tablas iniciales:
   - **PostgreSQL:** [database/init.sql](database/init.sql)
   - **MySQL (Hostinger, phpMyAdmin):** [database/init.mysql.sql](database/init.mysql.sql)  
   Si no lo usas, el arranque puede crear o migrar el esquema según variables (ver `.env.example`).

### 2. Variables de entorno (backend)

Copia la plantilla y ajusta valores:

- En la raíz del repo: [.env.example](.env.example)  
- O en `backend/`: [backend/.env.example](backend/.env.example)

### 3. Backend

```bash
cd backend
npm install
npm run dev
```

Por defecto suele escuchar en el puerto **3000** (o el que definas en `PORT`).

### 4. Frontend

En otra terminal:

```bash
cd frontend
npm install
npm run dev
```

Vite en desarrollo **reenvía** las rutas `/api` al backend (ver `frontend/vite.config.mjs`). No hace falta cambiar `baseURL` en el cliente para trabajar en local.

---

## Producción y hosting (resumen)

1. **Construir el frontend** (genera `frontend/dist`):

   ```bash
   npm run build
   ```

   Desde la raíz del monorepo esto instala dependencias de backend y frontend y ejecuta el build de Vite. Alternativa: `cd frontend && npm install && npm run build`.

2. **Configurar `.env` del backend** en el servidor con al menos:
   - `NODE_ENV=production`
   - `JWT_SECRET` (obligatorio; cadena larga y secreta)
   - Conexión a BD: **`DATABASE_URL`** (`mysql://...` o `postgres://...`) **o** variables `MYSQL_*` (ver `.env.example`)

3. **Arrancar la API** desde la raíz del repo (así se resuelve bien la ruta a `frontend/dist`):

   ```bash
   npm start
   ```

   Equivale a `node backend/index.js`. El proceso debe poder leer `../frontend/dist` respecto a `backend/index.js`.

4. **Mismo origen:** si la app pública es `https://tudominio.com`, la API debe responder en ese mismo host (mismo esquema y dominio) bajo `/api`. Deja **`CORS_ORIGIN` vacío** en ese caso. Si el front vive en otro dominio, define `CORS_ORIGIN` con la URL del front (separadas por comas si hay varias).

5. **Seguridad inicial:** usa `ALLOW_SETUP=true` solo para crear el primer administrador vía API de setup si aplica; después pon **`ALLOW_SETUP=false`**.

6. **Comprobación:** `GET /health` debe responder con JSON indicando que el servicio está arriba.

**Nota:** Si despliegas la SPA en una **subcarpeta** del dominio (por ejemplo `/app/`), hace falta configurar `base` en Vite, `basename` en React Router y la `baseURL` de Axios; el proyecto, por defecto, asume la app en la **raíz** `/`.

### Hostinger (Cloud Startup) y GitHub

1. En **hPanel** → **Websites** → añade o edita el sitio y elige **Node.js** / **Node.js Web App** (según el nombre actual del panel).
2. **Importar repositorio Git** → autoriza **GitHub** y selecciona este repo y la rama **`main`**.
3. **Versión de Node:** **20** (alineada con `engines` en `package.json` y con `.nvmrc` en la raíz).
4. **Directorio raíz del proyecto:** la **raíz del repositorio** (donde está el `package.json` que define `build` y `start`).
5. **Comando de build:** `npm run build` (instala dependencias de `backend/` y `frontend/` y genera `frontend/dist`).
6. **Comando de inicio:** `npm start` (levanta Express y sirve el front ya construido).
7. **Variables de entorno** en el panel: copia lo necesario desde [`.env.example`](.env.example); **no** subas un archivo `.env` al repo. Imprescindibles en producción: `NODE_ENV=production`, `JWT_SECRET`, y la conexión a BD (`DATABASE_URL` o `MYSQL_*`).
8. Tras desplegar, comprueba `GET /health` en tu dominio.

Si el asistente de Hostinger pide tipo de framework y no detecta el monorepo, suele bastar **Express** u **Otro** con los comandos anteriores. Los textos exactos del panel pueden variar; la documentación oficial está en [cómo desplegar Node.js en Hostinger](https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/).

---

## Variables de entorno (backend) — referencia rápida

| Variable | Uso |
|----------|-----|
| `DATABASE_URL` | Preferido: `mysql://` o `postgres://` |
| `MYSQL_HOST`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE`, `MYSQL_PORT` | Alternativa si no usas `DATABASE_URL` (solo MySQL) |
| `DATABASE_SSL_DISABLE` | Solo Postgres en entornos sin TLS (p. ej. local); en la nube suele no aplicarse |
| `JWT_SECRET` | Obligatorio en producción |
| `JWT_EXPIRES_IN` | Opcional (p. ej. `24h`) |
| `CORS_ORIGIN` | Vacío si front y API son el mismo origen; si no, URLs separadas por comas |
| `ALLOW_SETUP` | `false` en producción salvo ventana de instalación inicial |
| `AUTO_SCHEMA` | Opcional; ver comentarios en `.env.example` |
| `PORT` | Puerto HTTP del proceso Node (el hosting puede inyectarlo) |

Backups opcionales a Google Drive: `GDRIVE_SERVICE_ACCOUNT_JSON_BASE64`, `GDRIVE_FOLDER_ID`, `BACKUP_CRON`. Endpoint manual (admin): `POST /api/backups/run`.

---

## Copia de seguridad de la base de datos

### PostgreSQL

```bash
pg_dump "$DATABASE_URL" > backup.sql
psql "$DATABASE_URL" < backup.sql
```

### MySQL

```bash
mysqldump --host "$MYSQL_HOST" --user "$MYSQL_USER" --password="$MYSQL_PASSWORD" "$MYSQL_DATABASE" > backup.sql
mysql --host "$MYSQL_HOST" --user "$MYSQL_USER" --password="$MYSQL_PASSWORD" "$MYSQL_DATABASE" < backup.sql
```

Si usas solo `DATABASE_URL`, puedes extraer host/usuario desde ahí o usar herramientas gráficas del proveedor de hosting.

---

## Licencia y uso

Repositorio privado del proyecto; ajusta esta sección según la política de tu organización.
