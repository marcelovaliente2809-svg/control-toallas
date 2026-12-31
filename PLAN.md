# PLAN — Control de toallas

Web para controlar el inventario de toallas entre **compras** y **housekeeping** de un hotel. Reemplaza el registro a mano y hace visibles las pérdidas que hoy no se reportan.

## 1. Decisiones tomadas

| Tema | Decisión |
|---|---|
| Alcance | Un solo hotel (sin tabla de sedes). |
| Tipos de toalla | Catálogo editable por admin (baño, mano, piso, piscina…). Se desactivan, no se borran. |
| Ubicaciones | Fijas: `bodega`, `en_uso`, `lavanderia`. `en_uso` es una sola ubicación y en pantalla se llama "En habitación". |
| Ciclo | bodega → en uso → lavandería → **siempre** vuelve a bodega. |
| Saldo | Nunca se guarda ni se edita. Se calcula sumando movimientos. |
| Movimientos | Solo se insertan. No se editan ni se borran. Un error se corrige con un movimiento de **reversión**. |
| Bajas y pérdidas | Housekeeping las registra directo, con causa obligatoria. No requieren aprobación. |
| Habitación | Una causa puede marcarse como *requiere habitación* (de entrada, «Huésped se la llevó»). El número se escribe libre: no hay lista fija de habitaciones. |
| Ajustes | Solo nacen de un conteo físico aprobado por admin. |
| Compras | Compras crea una **orden de compra**, que no suma al saldo. A bodega solo entra lo que housekeeping (o admin) registra como recibido. Nadie registra una compra directa a bodega. |
| Entregas parciales | Una orden admite varias recepciones. No se puede recibir más de lo pendiente: el sobrante se anota en la nota. |
| Revisión | Compras (o admin) marca cada recepción como *conforme* o *con novedad* (nota obligatoria). No toca el saldo. Puede cambiar de resultado y queda el historial. |
| Pendiente | Se puede cerrar o cancelar, por orden completa o por tipo de toalla, con motivo obligatorio. Compras y admin. |
| Órdenes | No se editan. Una orden equivocada se cancela y se crea otra. |
| Qué ve housekeeping | Tipos, cantidades, proveedor, documento y notas. Nunca costos ni totales. |
| Compras anteriores | Las registradas antes de las órdenes quedan como "compra directa" y siguen contando. |
| Costos | Compras fija el costo en la orden. Si la factura difiere, registra el costo facturado al revisar, con motivo. El promedio solo cuenta lo recibido, con su costo vigente. Las salidas ya registradas conservan su foto del costo. |
| Histórico de pérdidas | Totales mensuales anteriores al sistema, marcados *registrado* o *estimado*. Es solo informativo: no toca el saldo. |
| Acceso | No hay registro público. El admin invita por email y asigna el rol. Login con email y contraseña. |
| Zona horaria | `America/Panama` (UTC−5, sin horario de verano). Los meses, los días y el límite de atraso se calculan en esta zona, tanto en la DB como en la app. |
| Moneda | USD. Formato `es-PA`: `$1,234.50`. |
| Retornos de lavandería | Los registra housekeeping (y admin). |
| Fechas pasadas | Compras y housekeeping pueden registrar movimientos (incluidas las recepciones) con hasta **5 días** de atraso. El admin no tiene ese límite. |
| Inventario inicial | Se carga con un primer conteo físico (ver §5.4). El admin puede indicar un costo unitario de referencia para ese stock. |

## 2. Modelo de datos (Supabase / Postgres)

Los nombres del dominio van en español y en `snake_case`. Todas las tablas tienen `id uuid` y `creado_en timestamptz default now()`.

### 2.1 Enums

- `rol`: `compras` | `housekeeping` | `admin`
- `ubicacion`: `bodega` | `en_uso` | `lavanderia`
- `tipo_movimiento`: `compra` | `entrega` | `envio_lavanderia` | `retorno` | `baja` | `perdida` | `ajuste`
- `estado_conteo`: `borrador` | `enviado` | `aprobado` | `rechazado`
- `naturaleza_historico`: `registrado` | `estimado`
- `resultado_revision`: `conforme` | `con_novedad`

### 2.2 Tablas

**`perfiles`**: uno por usuario de `auth.users`.
| columna | tipo | notas |
|---|---|---|
| id | uuid PK | = `auth.users.id` |
| nombre | text | |
| rol | rol | |
| activo | bool | `false` bloquea el acceso sin borrar la historia |

**`tipos_toalla`**
| columna | tipo | notas |
|---|---|---|
| nombre | text unique | "Toalla de baño" |
| orden | int | orden en pantallas |
| activo | bool | si es `false`, no aparece en formularios nuevos |

**`causas`**: catálogo de causas para bajas y pérdidas.
| columna | tipo | notas |
|---|---|---|
| nombre | text | |
| aplica_a | tipo_movimiento | solo `baja` o `perdida` |
| activo | bool | |
| requiere_habitacion | bool | si es `true`, registrar con esta causa exige la habitación |

Causas iniciales:
- Baja: desgaste, mancha irrecuperable, rotura.
- Pérdida: huésped se la llevó, extravío en lavandería, extravío interno, causa desconocida.

**`movimientos`**: append-only, es la única fuente del saldo.
| columna | tipo | notas |
|---|---|---|
| lote_id | uuid | agrupa las líneas de un mismo registro (ej. una entrega de 3 tipos) |
| tipo | tipo_movimiento | |
| tipo_toalla_id | FK tipos_toalla | |
| cantidad | int | `> 0`, siempre positiva; el sentido lo dan origen y destino |
| origen | ubicacion null | `null` = fuera del sistema (proveedor, basura) |
| destino | ubicacion null | `null` = fuera del sistema |
| causa_id | FK causas null | obligatoria en `baja` y `perdida` |
| habitacion | text null | solo `baja` y `perdida`, 1 a 20 caracteres; obligatoria si la causa la requiere. La reversión la copia |
| costo_unitario | numeric(12,2) null | en `compra` lo ingresa el usuario; en salidas (`baja`, `perdida`, ajuste negativo) se guarda una foto del costo promedio al momento de registrar |
| proveedor, documento_ref | text null | solo compra (n° de factura o guía) |
| nota | text null | |
| fecha_movimiento | timestamptz | cuándo ocurrió (puede ser anterior a `creado_en`) |
| conteo_id | FK conteos null | solo en `ajuste` |
| recepcion_id | FK recepciones null | solo en `compra`; obligatorio en las compras nuevas |
| revierte_id | FK movimientos null, unique | si es una reversión, apunta al movimiento original |
| creado_por | FK perfiles | |

Origen y destino válidos por tipo (`CHECK`):
| tipo | origen | destino |
|---|---|---|
| compra (recibida) | null | bodega |
| entrega | bodega | en_uso |
| envio_lavanderia | en_uso | lavanderia |
| retorno | lavanderia | bodega |
| baja / perdida | cualquier ubicación | null |
| ajuste | (null, X) si suma · (X, null) si resta | |
| reversión | origen y destino del original, invertidos | |

**`conteos`**: conteo físico mensual.
| columna | tipo | notas |
|---|---|---|
| mes | date | primer día del mes; único entre conteos no rechazados |
| fecha_corte | timestamptz | momento contra el que se compara el saldo del sistema |
| estado | estado_conteo | |
| creado_por, enviado_por, enviado_en | | |
| revisado_por, revisado_en, nota_revision | | admin |

**`conteo_lineas`**
| columna | tipo | notas |
|---|---|---|
| conteo_id | FK | |
| tipo_toalla_id | FK | |
| ubicacion | ubicacion | |
| cantidad_contada | int `>= 0` | |
| saldo_sistema | int | foto del saldo al `fecha_corte`, se toma al enviar |
| diferencia | int generated | `cantidad_contada - saldo_sistema` |
| unique (conteo_id, tipo_toalla_id, ubicacion) | | |

**`perdidas_historicas`**: informativo, no participa en ningún saldo.
| columna | tipo | notas |
|---|---|---|
| mes | date | primer día del mes |
| tipo_toalla_id | FK null | `null` si el dato histórico no distingue tipo |
| causa_id | FK null | |
| cantidad | int `> 0` | |
| naturaleza | naturaleza_historico | registrado o estimado |
| costo_estimado | numeric null | monto total, si se conoce |
| fuente, nota | text | de dónde sale el dato ("planilla 2025", "estimación jefa HK") |
| creado_por, actualizado_por, actualizado_en | | el admin puede corregirlo; queda registro de quién |

**Órdenes de compra.** Las seis tablas son de solo inserción. El estado, lo recibido y lo pendiente se calculan, no se guardan.

| tabla | columnas principales |
|---|---|
| **`ordenes_compra`** | `numero` (correlativo, se muestra `OC-0012`), `fecha_pedido` date, `proveedor`, `documento_ref`, `nota`, `creado_por` |
| **`orden_compra_lineas`** | `orden_id`, `tipo_toalla_id`, `cantidad > 0`, `costo_unitario` obligatorio; único (`orden_id`, `tipo_toalla_id`) |
| **`recepciones`** | `orden_id`, `fecha_recepcion`, `documento_ref` (guía), `nota`, `creado_por` |
| **`recepcion_revisiones`** | `recepcion_id`, `resultado`, `nota` (obligatoria en novedad), `secuencia`, `creado_por`. Vale la última |
| **`revision_costos`** | `revision_id`, `tipo_toalla_id`, `costo_unitario >= 0`, `motivo` obligatorio, `secuencia`, `creado_por`. Vale la última por recepción y tipo |
| **`orden_cierres`** | `orden_id`, `tipo_toalla_id`, `cantidad > 0`, `motivo` obligatorio, `creado_por` |

- La cantidad recibida vive **solo** en `movimientos` (tipo `compra`), con el costo y el proveedor de la orden.
- `pendiente = pedida − recibida (neta de reversiones) − cerrada`. Revertir una recepción devuelve la cantidad a pendiente.
- Estado de la orden: `en_pedido` (pendiente, nada recibido), `parcial`, `recibida` (todo llegó), `cerrada` (se cerró algo con entregas), `cancelada` (se cerró sin recibir nada).
- **Costo vigente** de una recepción × tipo: la última corrección de `revision_costos`; si no hay, el costo de la orden.

### 2.3 Vistas y funciones

- **`v_saldos`**: saldo por `tipo_toalla_id × ubicacion`. Suma `cantidad` donde la ubicación es `destino` y resta donde es `origen`.
- **`saldo_al(fecha)`**: lo mismo, pero filtrando `fecha_movimiento <= fecha`. Se usa en conteos y reportes.
- **`costo_promedio(tipo_toalla_id, fecha)`**: promedio ponderado de lo recibido (y ajustes positivos con costo) hasta esa fecha, con el **costo vigente** de cada recepción. Una corrección cuenta desde la fecha de recepción, aunque las toallas ya hayan salido de bodega. Lo pendiente y lo revertido no cuentan.
- **`v_ordenes`**, **`v_orden_lineas`**, **`v_recepciones`**, **`v_en_pedido`**: estado, pedido/recibido/cerrado/pendiente y última revisión. Los costos y montos salen en `null` para housekeeping, igual que en `v_movimientos` (que además expone `costo_vigente`).
- **`v_perdidas_mensuales`**: por mes × tipo × causa: cantidad y valor de bajas, pérdidas reportadas, ajustes negativos ("diferencia no explicada") y ajustes positivos. Excluye pares movimiento/reversión.

### 2.4 Reglas que hace cumplir la base de datos (no solo la UI)

1. **Inmutabilidad.** No hay políticas RLS de `UPDATE` ni `DELETE` sobre `movimientos`, `conteo_lineas` de conteos aprobados ni `conteos` aprobados. Además, un trigger `BEFORE UPDATE OR DELETE` lanza un error, incluso para `service_role`.
2. **Escrituras por RPC.** Los movimientos se crean solo con funciones `SECURITY DEFINER`:
   - `registrar_lote(tipo, lineas[], fecha, causa, …)`: valida el rol contra el tipo, las causas y las fechas, y que no quede saldo negativo. No registra compras.
   - `crear_orden_compra(lineas[], fecha, proveedor, …)`, `registrar_recepcion(orden, lineas[], fecha, …)`, `revisar_recepcion(recepcion, resultado, nota, costos[], motivo)`, `cerrar_pendiente(orden, motivo, tipo?)`.
   - `revertir_movimiento(id, motivo)`: solo admin. Inserta el movimiento inverso; un movimiento no se puede revertir dos veces.
   - `enviar_conteo(id)`, `aprobar_conteo(id, nota)`, `rechazar_conteo(id, nota)`.
3. **Sin saldo negativo.** `registrar_lote` toma `pg_advisory_xact_lock` por tipo de toalla y rechaza la operación si la ubicación de origen quedaría bajo 0. El mensaje explica qué falta registrar o sugiere hacer un conteo.
4. **Fechas.** `fecha_movimiento` no puede ser futura, no puede ser anterior al último `fecha_corte` aprobado (para no alterar un conteo cerrado) y respeta el límite de atraso por rol.
5. **Usuario activo.** Todas las políticas exigen `perfiles.activo = true`. El rol se lee con la función `rol_actual()`, nunca desde el cliente.
6. **Pedir no es tener.** Una orden nunca suma al saldo. A bodega solo entra lo recibido, nunca más de lo pendiente.
7. **Un costo no se edita.** La corrección es un registro nuevo, con motivo, dentro de una revisión.
8. **Habitación.** `registrar_lote` exige la habitación cuando la causa la requiere y la rechaza cuando no. Marcar una causa no cambia los movimientos anteriores, que quedan sin habitación.

## 3. Permisos por rol

| Acción | compras | housekeeping | admin |
|---|:-:|:-:|:-:|
| Ver saldos (cantidades) | ✅ | ✅ | ✅ |
| Ver costos y montos | ✅ | ❌ | ✅ |
| Ver órdenes, recepciones y "En pedido" (cantidades) | ✅ | ✅ | ✅ |
| Crear **orden de compra** | ✅ | ❌ | ✅ |
| Registrar **recepción** de una orden | ❌ | ✅ | ✅ |
| **Revisar** una recepción (conforme / con novedad) | ✅ | ❌ | ✅ |
| Registrar el **costo facturado** y ver sus correcciones | ✅ | ❌ | ✅ |
| **Cerrar o cancelar** lo pendiente | ✅ | ❌ | ✅ |
| Registrar **entrega**, **envío a lavandería**, **retorno** | ❌ | ✅ | ✅ |
| Registrar **baja / pérdida** (con causa) | ✅ (solo desde bodega) | ✅ | ✅ |
| Ver movimientos | ✅ | ✅ | ✅ |
| **Revertir** un movimiento | ❌ | ❌ | ✅ |
| Crear y llenar un conteo, enviarlo a revisión | ✅ | ✅ | ✅ |
| **Aprobar / rechazar** un conteo (genera ajustes) | ❌ | ❌ | ✅ |
| Reporte de pérdidas y exportación a Excel | ✅ | ❌ | ✅ |
| Histórico de pérdidas: ver | ✅ | ❌ | ✅ |
| Histórico de pérdidas: cargar y editar | ❌ | ❌ | ✅ |
| Tipos de toalla, causas, usuarios | ❌ | ❌ | ✅ |

> El admin puede aprobar un conteo que él mismo llenó. Queda registrado quién lo llenó y quién lo aprobó.

## 4. Pantallas

Diseño *mobile-first*: botones grandes, una acción por pantalla, selector numérico con +/− y teclado numérico. Navegación con barra inferior en el celular y lateral en escritorio. Fechas con formato `dd/mm/aaaa` y montos en formato local.

| Ruta | Quién | Contenido |
|---|---|---|
| `/login` | todos | Email y contraseña. Recuperación de contraseña. |
| `/` Inicio | todos | Tarjetas de saldo por ubicación (total y por tipo). **En pedido** aparte: no suma al total ni al valor. Avisos de órdenes por recibir (HK, admin) y recepciones por revisar (compras, admin). Accesos rápidos según el rol, aviso si falta el conteo del mes. |
| `/registrar` | según rol | Grilla de botones por tipo de movimiento (solo los que el rol puede usar). |
| `/registrar/[tipo]` | según rol | Formulario de lote: una fila por tipo de toalla con su cantidad, fecha (por defecto ahora), causa si aplica (con habitación si la causa la requiere) y nota. Muestra el saldo disponible en el origen. Pide confirmación con un resumen. |
| `/ordenes` | todos | Órdenes abiertas, por revisar o todas, con estado y avance. Monto solo compras y admin. |
| `/ordenes/nueva` | compras, admin | Cantidad y costo por tipo, proveedor, documento, fecha, nota, resumen y confirmación. |
| `/ordenes/[id]` | todos | Líneas, recepciones con su revisión, cierres con motivo y los botones de cada rol. |
| `/ordenes/[id]/recibir` | housekeeping, admin | Solo tipos con pendiente. Empieza vacío para que cuenten de verdad. Fecha, n° de guía, nota y confirmación. |
| `/ordenes/[id]/recepciones/[recepcionId]/revisar` | compras, admin | Conforme o con novedad. Costo facturado por tipo con motivo, resumen de la diferencia e historial. |
| `/movimientos` | todos | Lista con filtros (fecha, tipo, tipo de toalla, usuario). Las reversiones se ven tachadas y enlazadas. |
| `/movimientos/[id]` | todos | Detalle. El admin ve el botón **Revertir** (pide motivo). |
| `/conteos` | compras, HK, admin | Conteos por mes con su estado. Botón "Iniciar conteo del mes". |
| `/conteos/[id]` | compras, HK, admin | Llenado por ubicación (pestañas bodega / en habitación / lavandería) × tipo. Se guarda como borrador. |
| `/conteos/[id]/revision` | admin | Tabla contado vs. sistema vs. diferencia, en rojo si falta y en verde si sobra, con el valor de la diferencia. Botones **Aprobar** (genera ajustes) y **Rechazar** (con nota). |
| `/reportes/perdidas` | compras, admin | Selector de mes. Resumen por tipo y causa con cantidad y monto: bajas, pérdidas reportadas, diferencias de conteo y total. Tendencia de 12 meses que incluye el histórico, distinguiendo registrado y estimado. Botón **Exportar a Excel**. |
| `/historico` | compras (ver), admin | Lista y formulario de totales mensuales previos, con etiqueta Registrado / Estimado. |
| `/admin` | admin | En el celular, agrupa Usuarios y Catálogos. |
| `/admin/usuarios` | admin | Invitar por email, asignar rol, activar o desactivar. |
| `/admin/catalogos` | admin | Tipos de toalla y causas: crear, ordenar, desactivar. En las causas, marcar *requiere habitación*. |

### Excel del reporte mensual
Lo genera un *route handler* en el servidor con `exceljs`, y tiene tres hojas:
1. **Resumen**: por tipo × categoría (baja, pérdida reportada, diferencia de conteo), con cantidad, costo promedio y monto.
2. **Detalle**: cada movimiento del mes que resta inventario, con fecha, tipo, cantidad, causa, habitación, usuario y nota.
3. **Histórico**: meses previos, con la columna *naturaleza* (registrado / estimado).

## 5. Flujos clave

### 5.1 Uso diario
Compras crea la orden de compra y housekeeping la recibe cuando llega (§5.5). Housekeeping registra la entrega (bodega → habitación), el envío a lavandería (habitación → lavandería) y el retorno (lavandería → bodega). Cuando una toalla se daña o desaparece, se registra una baja o pérdida con su causa.

### 5.2 Corrección de errores
Los movimientos no se editan. El admin abre el movimiento equivocado y elige **Revertir** indicando un motivo. Se crea el movimiento inverso, enlazado al original, y luego se registra el correcto.

### 5.3 Conteo mensual
0. Antes de iniciar, se registran las recepciones ya llegadas. Si se cuentan toallas sin recepción, entran como ajuste y luego se duplican al recibirlas.
1. Alguien inicia el conteo del mes. Se fija `fecha_corte`, que por defecto es el momento de inicio.
2. Se llenan las cantidades por ubicación y tipo. Para lavandería se usa el remito o la información de la lavandería.
3. Al **enviar**, se guarda la foto `saldo_sistema = saldo_al(fecha_corte)` y se calcula la diferencia.
4. El admin revisa. Al **aprobar**, una transacción crea un `ajuste` por cada línea con diferencia distinta de 0, con `fecha_movimiento = fecha_corte`. Los ajustes negativos guardan el costo promedio. Al **rechazar**, el conteo vuelve a borrador con la nota del admin.
5. Los ajustes negativos aparecen en el reporte como **"pérdida no explicada"**. Esa es la métrica principal: muestra la diferencia entre lo que se reporta y lo que realmente falta.

### 5.4 Arranque (inventario inicial)
El primer conteo se hace con el saldo del sistema en 0. Al aprobarlo, todo lo contado entra como ajuste positivo. Antes de aprobar, el admin puede indicar un costo unitario de referencia por tipo, para que el costo promedio tenga una base. Este ajuste inicial se marca y se excluye del reporte de pérdidas.

### 5.5 Compra y recepción
1. **Compras** crea la orden con cantidades y costos. Queda *En pedido*: no cambia ningún saldo ni el costo promedio.
2. **Housekeeping** abre la orden (sin montos) y registra lo que llegó y acepta. Entra a bodega en ese momento. Puede haber varias entregas; lo que no llega o se devuelve sigue pendiente.
3. **Compras** revisa cada recepción: *conforme* o *con novedad*. Si la factura trae otro costo, lo registra con motivo.
4. Lo que ya no va a llegar se **cierra** (o se **cancela**, si no llegó nada) con motivo.
5. Si la cantidad recibida quedó mal, el admin revierte el movimiento: la cantidad vuelve a quedar pendiente y se registra de nuevo (con el costo de la orden; el facturado se vuelve a indicar). La base rechaza la reversión si esas toallas ya salieron de bodega.

## 6. Arquitectura

- **Next.js App Router con TypeScript.** Server Components para leer datos y Server Actions para escribir. Las actions llaman a las RPC de Supabase y validan la entrada con **Zod**.
- **Supabase**: `@supabase/ssr` maneja la sesión en cookies, y un middleware refresca la sesión y protege las rutas. La `service_role` se usa solo en el servidor y solo para invitar usuarios.
- **Migraciones** en `supabase/migrations/`. Los tipos TypeScript se generan con `supabase gen types`.
- **Tests**:
  - Reglas de base de datos con pgTAP (`supabase test db`): inmutabilidad, saldo negativo, permisos por rol, aprobación de conteos.
  - Lógica pura con Vitest: valorización y armado del reporte.
  - Flujos principales con Playwright en el viewport de un celular.
- **Despliegue**: Vercel + un proyecto Supabase de producción y otro de staging.

Estructura propuesta:
```
app/
  (auth)/login/
  (app)/            # layout con navegación; requiere sesión
    page.tsx        # inicio
    registrar/  movimientos/  conteos/  reportes/  historico/  admin/
  api/reportes/perdidas/excel/route.ts
lib/
  supabase/         # clientes server/browser, tipos generados
  dominio/          # reglas puras: tipos de movimiento, permisos, valorización
  validacion/       # esquemas Zod
components/
supabase/
  migrations/  seed.sql  tests/
```

## 7. Fases

| Fase | Entregable | Criterio de "listo" |
|---|---|---|
| **0. Base** | Proyecto Next.js + Tailwind, Supabase local, lint, typecheck, Vitest, estructura de carpetas, layout mobile vacío. | `npm run build` y `npm run lint` pasan. `supabase start` levanta. |
| **1. Datos y reglas** | Migraciones: enums, tablas, vistas, funciones RPC, triggers de inmutabilidad, RLS. Semilla con tipos, causas y usuarios de prueba. | Los tests pgTAP cubren las reglas de §2.4 y la matriz de §3. |
| **2. Acceso** | Login, middleware, `perfiles`, invitación de usuarios, activar y desactivar, catálogos admin. | Cada rol ve solo lo suyo. Un usuario desactivado no entra. |
| **3. Movimientos** | Inicio con saldos, `/registrar` en lotes, lista y detalle, reversión. | Un flujo completo compra → entrega → lavandería → retorno → pérdida deja los saldos correctos. Ningún movimiento se puede editar ni borrar. |
| **3b. Órdenes de compra** | Órdenes, recepciones parciales, revisión con costo facturado, cierre con motivo, "En pedido" en el inicio. | Pedir 100 no mueve bodega; recibir 60 y luego 30 deja bodega en 90; cerrar 10 con motivo cierra la orden; corregir un costo cambia el promedio aunque bodega esté en 0; housekeeping no obtiene ningún monto. |
| **4. Conteos** | Iniciar, llenar, enviar, revisar, aprobar o rechazar. Ajustes automáticos. Carga inicial. | La aprobación genera los ajustes y deja el saldo igual a lo contado. |
| **5. Reportes** | Reporte mensual de pérdidas, valorización, export Excel, histórico registrado/estimado y tendencia. | El Excel cuadra con la pantalla. El histórico no altera ningún saldo. |
| **6. Salida a producción** | Pulido mobile, e2e con Playwright, despliegue, conteo inicial real, guía corta de uso para cada rol. | El equipo opera un mes completo y cierra su primer conteo. |

Mejoras posibles después: subdividir "en habitación" por piso, alertas de stock mínimo en bodega, PWA instalable y uso sin conexión, foto adjunta en bajas.
