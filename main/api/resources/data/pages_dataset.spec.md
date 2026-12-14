# Especificación del Dataset `pages_dataset.json`

- **Archivo:** `main/api/resources/data/pages_dataset.json`
- **Módulo:** Pages (`Notion-Version: 2025-09-03`)
- **Autor:** Kevin Uruchi Coarite
- **Generado con:** GenAI (Claude, Anthropic) y revisado manualmente contra la documentación de Notion y las ejecuciones reales
- **Endpoints cubiertos:** `POST /v1/pages`, `GET /v1/pages/{page_id}` y `PATCH /v1/pages/{page_id}`
- **Consumido por:** `tests/hooks/pages/pagesHooks.ts` (`PAGES_DATA`, `BAD_UUIDS`), `tests/scenarios/pages/pages.stateless.test.ts` y `tests/scenarios/pages/pages.post.test.ts` (TC_PAGES_048)

---

## 1. Propósito

Centralizar los datos de prueba negativos y de borde del módulo Pages en un solo archivo, para que los casos parametrizados (`it.each`) lean sus valores del dataset en lugar de tenerlos escritos en el código. Así un valor nuevo se agrega en el JSON y todos los casos que lo usan lo ejecutan sin cambiar la lógica del test.

---

## 2. Estructura del JSON

| Grupo                 | Tipo       | Descripción                                                                                    |
| --------------------- | ---------- | ---------------------------------------------------------------------------------------------- |
| `metadata`            | `object`   | Módulo, versión de Notion, autor, fecha, herramienta GenAI usada y ruta de esta especificación |
| `invalidPageIds`      | `object[]` | IDs de página con formato inválido (en el path o en `parent.page_id`)                          |
| `malformedJsonBodies` | `object[]` | Cuerpos que no son JSON válido para `POST /v1/pages`                                           |
| `emptyIds`            | `object[]` | Cadenas vacías usadas como ID en el body o en el path                                          |
| `literalTextPayloads` | `object[]` | Payloads XSS e inyección que deben guardarse como texto literal                                |

Cada entrada tiene los campos siguientes.

| Campo            | Tipo                 | Obligatorio | Descripción                                                                                                           |
| ---------------- | -------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------- |
| `value`          | `string`             | Sí          | Valor que se envía a la API                                                                                           |
| `category`       | `enum`               | Sí          | `invalid_format`, `boundary_value`, `malformed_json`, `xss`, `sql_injection`, `nosql_injection`, `template_injection` |
| `description`    | `string`             | Sí          | Qué representa el valor                                                                                               |
| `expectedStatus` | `number \| number[]` | No          | Código HTTP esperado (lista cuando Notion acepta más de uno)                                                          |
| `expectedCode`   | `string \| null`     | No          | `code` del objeto de error de Notion (`null` cuando solo se valida el status)                                         |
| `target`         | `string`             | No          | Solo en `emptyIds`, indica si el valor va en el body o en el path                                                     |
| `usedBy`         | `string[]`           | Sí          | IDs de los casos de prueba que consumen el valor                                                                      |

---

## 3. Reglas de clasificación

| `category`           | Comportamiento esperado de Notion                           | HTTP          | `code` esperado       |
| -------------------- | ----------------------------------------------------------- | ------------- | --------------------- |
| `invalid_format`     | Rechazo del validador de UUID                               | `400`         | `validation_error`    |
| `boundary_value`     | Longitud fuera del UUID (31 y 33 caracteres) o cadena vacía | `400` / `404` | `validation_error`    |
| `malformed_json`     | Rechazo del parser del body                                 | `400`         | `invalid_json` en `{` |
| `xss`, `*_injection` | Se acepta y se guarda sin evaluar ni sanitizar              | `200`         | (sin error)           |

---

## 4. Procedimiento GenAI

1. Se dieron al modelo el contrato del endpoint (path, body, códigos documentados), los casos existentes que tenían valores escritos en el código y el formato de `blocks_dataset.json` como referencia.
2. Se usó el prompt de la sección 5.
3. El resultado se revisó a mano. Se descartaron valores que Notion no responde de forma estable y se dejaron solo los que ya estaban validados contra el workspace real, para no cambiar el resultado de las suites.
4. Se conectó el dataset al código (`PAGES_DATA` en `pagesHooks.ts`) y se ejecutaron `pages.stateless.test.ts` y `pages.post.test.ts` para confirmar que el número de casos y los resultados no cambiaron.
5. Para agregar un valor nuevo se repite el prompt con el grupo correspondiente, se valida el status real con Postman o con la suite y luego se agrega la entrada con su `usedBy`.

---

## 5. Prompt utilizado

```text
Actúa como QA de APIs. Genera un dataset JSON para el módulo Pages de la Notion API
(versión 2025-09-03) con este formato: un objeto "metadata" (module, notionVersion,
generatedWith, author, description) y grupos de arreglos. Cada entrada debe tener
value, category, description, expectedStatus, expectedCode y usedBy.

Grupos:
1. invalidPageIds: IDs de página con formato inválido para GET/PATCH /v1/pages/{page_id}
   y para parent.page_id en POST /v1/pages. Incluye valores de borde alrededor de los
   32 caracteres de un UUID sin guiones.
2. malformedJsonBodies: cuerpos que no son JSON válido para POST /v1/pages.
3. emptyIds: cadena vacía como parent.page_id y como page_id en el path.
4. literalTextPayloads: payloads XSS, SQL, NoSQL y template injection que deben
   guardarse como texto literal en el título de la página.

Usa solo códigos de error documentados por Notion (validation_error, invalid_json,
object_not_found). No inventes códigos. Indica en usedBy los IDs de caso
TC_PAGES_017, TC_PAGES_021, TC_PAGES_044, TC_PAGES_048, TC_PAGES_GET_012,
TC_PAGES_GET_020 y TC_PAGES_PATCH_019 según corresponda.
```

---

## 6. Catálogo

| Grupo                 | `value`                     | `category`           | Status        | `code`             | Casos                                              |
| --------------------- | --------------------------- | -------------------- | ------------- | ------------------ | -------------------------------------------------- |
| `invalidPageIds`      | `123`                       | `invalid_format`     | `400`         | `validation_error` | TC_PAGES_021, TC_PAGES_GET_012, TC_PAGES_PATCH_019 |
| `invalidPageIds`      | `not-a-uuid`                | `invalid_format`     | `400`         | `validation_error` | TC_PAGES_021, TC_PAGES_GET_012, TC_PAGES_PATCH_019 |
| `invalidPageIds`      | `a` (x31)                   | `boundary_value`     | `400`         | `validation_error` | TC_PAGES_021, TC_PAGES_GET_012, TC_PAGES_PATCH_019 |
| `invalidPageIds`      | `a` (x33)                   | `boundary_value`     | `400`         | `validation_error` | TC_PAGES_021, TC_PAGES_GET_012, TC_PAGES_PATCH_019 |
| `malformedJsonBodies` | `{`                         | `malformed_json`     | `400`         | `invalid_json`     | TC_PAGES_017                                       |
| `malformedJsonBodies` | (vacío)                     | `malformed_json`     | `400`         | -                  | TC_PAGES_017                                       |
| `malformedJsonBodies` | `{"parent":{},}`            | `malformed_json`     | `400`         | -                  | TC_PAGES_017                                       |
| `malformedJsonBodies` | `not json`                  | `malformed_json`     | `400`         | -                  | TC_PAGES_017                                       |
| `emptyIds`            | (vacío) en `parent.page_id` | `boundary_value`     | `400`         | `validation_error` | TC_PAGES_044                                       |
| `emptyIds`            | (vacío) en el path          | `boundary_value`     | `400` / `404` | -                  | TC_PAGES_GET_020                                   |
| `literalTextPayloads` | `<script>alert(1)</script>` | `xss`                | `200`         | -                  | TC_PAGES_048                                       |
| `literalTextPayloads` | `' OR 1=1; --`              | `sql_injection`      | `200`         | -                  | TC_PAGES_048                                       |
| `literalTextPayloads` | `{{7*7}}`                   | `template_injection` | `200`         | -                  | TC_PAGES_048                                       |
| `literalTextPayloads` | `{"$ne":null}`              | `nosql_injection`    | `200`         | -                  | TC_PAGES_048                                       |
| `literalTextPayloads` | `javascript:alert(1)`       | `xss`                | `200`         | -                  | TC_PAGES_048                                       |
