# Especificación del Dataset `databases_invalid_ids.csv`

- **Archivo:** `main/api/resources/data/databases_invalid_ids.csv`
- **Módulo:** Databases (`Notion-Version: 2025-09-03`)
- **Autor:** Sebastián Pereyra
- **Endpoints cubiertos:** `GET /v1/databases/{database_id}` y `PATCH /v1/databases/{database_id}` (ejecutado de forma data-driven en `tests/scenarios/databases/databases.data-driven.test.ts`)

---

## 1. Propósito

Probar de manera parametrizada (*data-driven*) el comportamiento del validador de parámetro de ruta `database_id` frente a entradas malformadas, UUIDs válidos inexistentes, intentos de inyección, caracteres especiales y valores límite sin duplicar casos de prueba.

---

## 2. Estructura y Esquema de Columnas (CSV RFC 4180)

| Columna | Tipo | Obligatoria | Descripción |
|---|---|---|---|
| `id` | `number` | Sí | Identificador secuencial de fila (`1`–`15`). |
| `test_case_id` | `string` | Sí | Código único del caso con formato `TC_DB_DD_<NNN>`. |
| `category` | `enum` | Sí | Categoría funcional del dato: `invalid_format`, `nonexistent_uuid`, `injection_attempt`, `special_characters`, `boundary_value`. |
| `input_value` | `string` | Sí | Valor enviado como segmento `{database_id}` en la URL (campos con espacios, comillas o símbolos van entrecomillados). |
| `expected_status_code` | `number` | Sí | Código HTTP esperado (`400` o `404`). |
| `description` | `string` | Sí | Descripción técnica del vector de prueba. |

---

## 3. Reglas de Clasificación y Códigos de Error Esperados

| `category` | Comportamiento esperado de Notion API | HTTP Status | `NotionError.code` esperado | Tag en Vitest |
|---|---|---:|---|---|
| `invalid_format` | Rechazo sintáctico en el validador de UUID de Notion | `400` | `validation_error` | `[Negative]` |
| `nonexistent_uuid` | UUIDv4 válido sin recurso asociado en el workspace | `404` | `object_not_found` | `[Negative]` |
| `injection_attempt` | Cadena SQLi codificada en URL, tratada como texto no-UUID | `400` | `validation_error` | `[Negative]` |
| `special_characters` | Payloads XSS o *path traversal* codificados en URL | `400` | `validation_error` | `[Negative]` |
| `boundary_value` | Longitudes límite (`1` char, `>250` chars) o Unicode/emoji | `400` | `validation_error` | `[Boundary]` |

---

## 4. Requisitos Técnicos de Implementación

1. **Codificación obligatoria de segmento (`encodeURIComponent`):**
   - `DatabasesAPI` debe aplicar `encodeURIComponent(databaseId)` al construir `/databases/${encodeURIComponent(databaseId)}`.
   - Esto evita que `TC_DB_DD_012` (`../../etc/passwd`) resuelva hacia una ruta distinta (*path traversal* en el cliente HTTP), preserva los espacios de `TC_DB_DD_003` (`"   "` → `%20%20%20`) y codifica correctamente `TC_DB_DD_015` (`データベース_🔥_error`).
2. **Parseo compatible con comillas RFC 4180:**
   - El cargador en `tests/hooks/databases/databasesHooks.ts` (`loadInvalidDatabaseIdsDataset()`) respeta campos entrecomillados (`"   "`, `"'; DROP TABLE databases; --"`) sin requerir dependencias externas.
3. **Validación contractual e integridad del error:**
   - Cada iteración verifica `status`, headers comunes y SLA (`< 10000 ms`), esquema `NotionErrorSchema` (`object === 'error'`, `status === expected_status_code`, `message.length > 0`) y `code` exacto (`validation_error` u `object_not_found`).

---

## 5. Catálogo de Casos (`15` filas)

| `test_case_id` | `category` | `input_value` | `expected_status_code` | `expected_code` | Descripción |
|---|---|---|---:|---|---|
| `TC_DB_DD_001` | `invalid_format` | `abc123` | `400` | `validation_error` | Cadena alfanumérica corta no UUID |
| `TC_DB_DD_002` | `invalid_format` | `not-a-valid-database-uuid` | `400` | `validation_error` | Texto con guiones sin formato UUID |
| `TC_DB_DD_003` | `invalid_format` | `"   "` | `400` | `validation_error` | Solo espacios en blanco |
| `TC_DB_DD_004` | `nonexistent_uuid` | `a1b2c3d4-e5f6-4a1b-8c2d-3e4f5a6b7c8d` | `404` | `object_not_found` | UUIDv4 válido no registrado |
| `TC_DB_DD_005` | `nonexistent_uuid` | `f47ac10b-58cc-4372-a567-0e02b2c3d479` | `404` | `object_not_found` | UUIDv4 válido no registrado |
| `TC_DB_DD_006` | `nonexistent_uuid` | `9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d` | `404` | `object_not_found` | UUIDv4 válido no registrado |
| `TC_DB_DD_007` | `nonexistent_uuid` | `3c9909af-72ee-4eed-87b6-e4d74c3d22e7` | `404` | `object_not_found` | UUIDv4 válido no registrado |
| `TC_DB_DD_008` | `nonexistent_uuid` | `6ba7b810-9dad-41d1-80b4-00c04fd430c8` | `404` | `object_not_found` | UUIDv4 válido no registrado |
| `TC_DB_DD_009` | `injection_attempt` | `'; DROP TABLE databases; --` | `400` | `validation_error` | Payload clásico de SQL injection |
| `TC_DB_DD_010` | `injection_attempt` | `' OR '1'='1` | `400` | `validation_error` | Payload booleano de SQL injection |
| `TC_DB_DD_011` | `special_characters` | `<script>alert(1)</script>` | `400` | `validation_error` | Payload XSS |
| `TC_DB_DD_012` | `special_characters` | `../../etc/passwd` | `400` | `validation_error` | Secuencia de *path traversal* |
| `TC_DB_DD_013` | `boundary_value` | `x` | `400` | `validation_error` | Límite mínimo de 1 carácter |
| `TC_DB_DD_014` | `boundary_value` | `a` (x250) | `400` | `validation_error` | Cadena sobredimensionada (>250 caracteres) |
| `TC_DB_DD_015` | `boundary_value` | `データベース_🔥_error` | `400` | `validation_error` | Unicode multibyte y emoji |
