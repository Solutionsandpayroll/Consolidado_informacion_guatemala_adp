# 🎨 Solutions & Payroll — Información de Empleados Aguinaldo

Aplicación web (Next.js + Neon) que centraliza los conceptos de nómina de los archivos Excel de costos (Julio–Noviembre, por quincena) y permite consultarlos por **ID de empleado**, con totales acumulados, desglose por quincena, filtro por conceptos y deducciones individuales.

## ✨ ¿Para qué sirve?

- Consolida en una base de datos los 10 archivos Excel (`public/Documentos Excel/*.xlsx`), 2 por mes (1Q y 2Q).
- Permite buscar un empleado por su **ID EMPLEADO** y ver, por concepto:
  - El **total acumulado** de todos los periodos.
  - El **desglose por quincena** (columnas Julio 1Q … Noviembre 2Q).
- Filtrar por uno o varios conceptos (chips) para aislar la información.
- Ingresar **deducciones individuales por concepto** cuando hay filtro activo: cada deducción se resta del total de su concepto y el resultado se refleja en la fila TOTAL.

## 🧱 Stack

| Capa | Tecnología |
|---|---|
| Framework | Next.js 16 (App Router, JavaScript) |
| Estilos | CSS puro (template corporativo S&P, `src/app/globals.css`) |
| Base de datos | PostgreSQL serverless en **Neon** |
| ORM | Prisma 7 (con `@prisma/adapter-pg`) |
| Lectura de Excel | SheetJS (`xlsx`) |

## 🚀 Cómo ejecutar

```bash
# 1. Instalar dependencias (ejecuta prisma generate automáticamente)
npm install

# 2. Configurar la conexión: archivo .env en la raíz
DATABASE_URL="postgresql://usuario:password@endpoint.neon.tech/neondb?sslmode=require&channel_binding=require"

# 3. (Solo la primera vez) crear las tablas en Neon
npm run db:migrate

# 4. Servidor de desarrollo
npm run dev
```

Abrir http://localhost:3000.

## 🔄 Proceso de importación de los Excel

1. Copiar los archivos `.xlsx` a `public/Documentos Excel/` (cada uno debe tener la hoja `InvoiceDetails`).
2. Ejecutar la importación:

```bash
curl -X POST http://localhost:3000/api/import
```

o desde PowerShell:

```powershell
Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/import"
```

3. La respuesta JSON trae un reporte por archivo: periodo detectado, empleados, valores cargados y advertencias de validación.

### Reglas del importador (`src/lib/importer.js`)

- **Encabezados**: fila 3 de `InvoiceDetails`; los datos empiezan en la fila 4.
- **Fin de datos**: se ignora toda fila sin valor en **ID EMPLEADO** (esto descarta la fila TOTAL, filas en blanco y filas sueltas con valores). El `0` cuenta como sin ID.
- **Periodo**: se deduce del nombre del archivo (mes + `1Q`/`2Q`).
- **Idempotente**: reimportar un archivo borra primero sus valores anteriores (no duplica).
- **Validación**: compara `TOTAL DEVENGO` de cada fila contra la suma de los conceptos de nómina (excluyendo "Sueldo Básico", que en las hojas es columna de referencia y no forma parte del devengo).

### Mapeo de conceptos (`src/lib/concepts.js`)

Los encabezados varían entre archivos; se unifican en 20 conceptos canónicos. Ejemplos:

| Variantes en los Excel | Concepto canónico |
|---|---|
| `SUELDO BASICO`, `Sueldo Mes` | Sueldo Básico |
| `SALARIO`, `Salario.. - 001050`, `001050 Salario` | Salario (001050) |
| `BONO DECRETO 79-89`, `Bonificacion Incentivo - 001751`, `001751 Bonificacion Incentivo` | Bonificación Incentivo 79-89 (001751) |
| `VIATICO POR DESPLAZAMIENTO`, `Viaticos Por Desplazamiento`, `001126 Viaticos por Desplazami` | Viáticos por Desplazamiento (001126) |
| `Horas Extras`, `001068 Horas Extras 1.50%` | Horas Extras (001068) |
| `COSTOS RECULTAMIENTO`, `COSTOS DE RECLUTAMIENTO` | Costos de Reclutamiento |
| `Daños y Perjuicios`, `DAÑOS Y PERJUICIOS` | Daños y Perjuicios |

Se **excluyen** por diseño: totales calculados (`TOTAL DEVENGO`, `DEVENGADOS`, `COSTO TOTAL`/`TOTAL COST`, `TOTAL`) y columnas de base duplicadas (`BASE`/`BASIC`/`BASICO`/`SALARIO BASICO`).

Si un Excel nuevo trae un encabezado desconocido, la importación falla con un mensaje indicando la columna; se agrega al `HEADER_MAP` de `src/lib/concepts.js` y se reimporta.

## 🗄️ Modelo de datos (Prisma)

```
Employee (id = ID EMPLEADO, name, dpi)
Period   (year, month, quincena, label, fileName) → 1 por quincena; unique(year, month, quincena)
Concept  (key, name, section, order, windowType) → catálogo de 20 conceptos + los custom; ventana por concepto
PayrollValue (employeeId + periodId + conceptId → amount)  ← clave compuesta
HeaderMapping (headerKey unique → conceptKey)    → mapeos guardados por el usuario al importar
```

Formato "largo": una fila por empleado × quincena × concepto. Así los totales son simples sumas y agregar meses solo requiere importar el archivo nuevo.

## 🔌 API

| Endpoint | Método | Descripción |
|---|---|---|
| `/api/import` | POST | Importa todos los `.xlsx` de `public/Documentos Excel` y devuelve el reporte |
| `/api/upload/preview` | POST | Analiza un Excel subido (multipart) sin guardarlo: periodo, stats, advertencias |
| `/api/upload/commit` | POST | Importa el Excel subido al periodo confirmado (reemplaza si ya existe) |
| `/api/employees/[id]` | GET | Empleado, periodos disponibles y conceptos con `total` y `byPeriod`. Acepta `?year=YYYY` |

## 🖥️ Uso de la interfaz

**Ventanas de acumulación por concepto.** Cada concepto tiene un `windowType`:

| windowType | Comportamiento | Conceptos |
|---|---|---|
| `aguinaldo` | Suma solo Dic (N-1) – Nov (N) | Aguinaldo |
| `bono14` | Suma solo Jul (N) – Jun (N+1) | Bono 14 |
| `all` | Suma todo el histórico, en tabla propia | Vacaciones |
| `none` | Suma todo el histórico, en la tabla general | Los demás |

La ventana "actual" se ancla al **último periodo importado** (no a la fecha del sistema): al importar una quincena que cae en el siguiente loop (ej. Dic-2026 para el aguinaldo), las columnas y el total rotan automáticamente a la ventana nueva; los datos del loop anterior siguen en la BD pero dejan de mostrarse en esa tabla.

En la vista de resultados, los conceptos con ventana propia (Aguinaldo, Bono 14, Vacaciones) se muestran en **tablas separadas y apiladas**, cada una con sus propias columnas; el resto va en la tabla "Conceptos generales". Todos se pueden seleccionar a la vez.

1. Escribir el **ID de empleado** (ej. `160252393220`) y presionar **Buscar**.
2. Ver la tabla: fila por concepto con su Total y el desglose por quincena; agrupada por sección (Nómina, Costo Empleador, Otros Costos, Total Quetzales).
3. **Filtrar**: hacer clic en los chips de conceptos (selección múltiple). Aparece la columna **Deducción** con un input por concepto. Si hay datos de varios años, aparece el filtro **Año** para no mezclar periodos en los totales.
4. Escribir una deducción: el Total de ese concepto se reduce y la fila **TOTAL** muestra la suma neta (y el acumulado de deducciones).
5. **Limpiar filtro** para volver a la vista completa.

## ⬆️ Importar quincenas nuevas desde la UI

En la card **"Importar quincena"**:

1. Arrastrar o seleccionar el `.xlsx` (hoja `InvoiceDetails`).
2. El sistema analiza el archivo **sin tocar la base de datos** y muestra una vista previa: periodo detectado del nombre, nº de empleados/filas y advertencias de validación.
3. **Encabezados sin relacionar**: si el archivo trae columnas desconocidas, el usuario debe decidir una por una antes de poder confirmar:
   - **Asignar a un concepto existente**,
   - **Crear concepto nuevo** (nombre + sección), o
   - **Ignorar la columna**.
   
   Con opción "Recordar para archivos futuros" (se guarda en la tabla `header_mappings`; los siguientes archivos ya no vuelven a preguntar).
4. El usuario **confirma siempre** año, mes y quincena (pre-rellenados cuando el nombre lo permite).
5. Si el periodo (año+mes+quincena) **ya existe**, se avisa y al confirmar se **reemplaza** con una transacción atómica (nunca queda a medias).
6. Resultado: resumen con empleados importados, valores guardados y si hubo reemplazo.

Endpoints: `POST /api/upload/preview` (análisis) y `POST /api/upload/commit` (guardar). El archivo no se persiste en disco; la base de datos es la fuente de verdad.

> ⚠️ Sin autenticación: cualquiera con acceso a la URL puede importar/reemplazar periodos. Restringir a red interna o agregar un token si se publica.

## 📦 Scripts npm

| Script | Acción |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | `prisma generate` + build de producción |
| `npm run start` | Servidor de producción |
| `npm run db:migrate` | `prisma migrate dev` (crear/aplicar migraciones) |
| `npm run db:deploy` | `prisma migrate deploy` (para producción) |
| `npm run db:studio` | Prisma Studio (explorar la BD visualmente) |

## 🆕 Agregar un mes nuevo (ej. Diciembre)

1. Copiar los Excel `1Q` y `2Q` a `public/Documentos Excel/` (el nombre debe contener el mes y la quincena).
2. Volver a lanzar `POST /api/import`.
3. Si aparecen encabezados sin mapear en el reporte, agregarlos a `src/lib/concepts.js` y repetir.

## ⚠️ Notas importantes

- **`.env` no se sube a Git** (ya está en `.gitignore`). La cadena de conexión de Neon es sensible.
- `src/generated/prisma` es código generado (también ignorado por Git); se recrea con `prisma generate`.
- Los Excel están dentro de `public/`, por lo que son accesibles por URL directa. Si contienen datos sensibles, mover la carpeta fuera de `public/` (ej. a la raíz `documentos/`) y ajustar `EXCEL_DIR` en `src/lib/importer.js`.
- La conexión usada es la **Pooled** de Neon (con `-pooler`); funciona tanto para la app como para las migraciones.

## 📄 Licencia

© 2026 Solutions & Payroll. Uso interno.
