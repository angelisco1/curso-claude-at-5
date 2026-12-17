# Checklist por categoría (OWASP Top 10 — 2021)

Punto de partida, no una lista cerrada: adáptala al stack del paquete (descarta lo que no aplique y añade lo propio). Los ejemplos están escritos para una API Node/Express con JWT y SQL, que es el caso habitual de este repo.

## A01 Broken Access Control

- Rutas con `authenticate` pero sin `authorize()` o sin comprobación de rol.
- Comprobación de rol sin comprobación de **propiedad o pertenencia**: IDOR por `:id`, acceso entre tenants (por ejemplo, el `restaurantId` de la URL o del body frente al del token).
- Servicios y repositorios que buscan solo por `id` y no por `id` + propietario o tenant.
- Escalada de privilegios: campos como `role` o `restaurantId` aceptados desde el cliente.
- Endpoints públicos que devuelven datos que deberían ser privados (datos personales, contacto).
- Transiciones de estado sin validar quién puede hacerlas.

## A02 Cryptographic Failures

- Secretos hardcodeados o con valor por defecto (JWT, claves de cifrado). ¿Falla el arranque si falta la variable? ¿Se carga realmente `.env`?
- Hash de contraseñas: algoritmo, sal, coste.
- Configuración JWT: algoritmo fijado, expiración, claims, `iss`/`aud`.
- Datos sensibles en respuestas (hashes, tokens) o en claro en BD y logs.
- TLS y transporte: HTTP sin HTTPS, cookies sin flags.

## A03 Injection

- SQL construido por concatenación o plantillas con entrada del usuario; placeholders en `LIMIT`, `OFFSET`, `ORDER BY` y `IN (...)`.
- `eval`, `new Function`, `child_process`, plantillas del servidor, NoSQL, rutas de fichero con entrada del usuario (path traversal).
- Falta de validación de tipos en body, query y params (objetos o arrays donde se espera un string).
- Salida sin escapar que llegue a un cliente (XSS almacenado), inyección en cabeceras y logs.

## A04 Insecure Design

- Falta de rate limiting y de protección frente a abuso en login, registro y recuperación.
- Lógica de negocio abusable: cantidades sin tope, bucles controlados por el cliente, operaciones sin transacción, validaciones de negocio ausentes.
- Registro público que permita elegir rol u otros campos privilegiados.
- Paginación sin tope y listados sin paginar.
- Enumeración de usuarios por mensajes, códigos o tiempos.
- Normalización de identificadores (emails en minúsculas).

## A05 Security Misconfiguration

- CORS abierto, falta de `helmet` y cabeceras de seguridad, `X-Powered-By`.
- Mensajes de error con detalles internos o stack traces; manejadores de error inconsistentes.
- Valores por defecto inseguros, credenciales del seed sin guarda de entorno.
- Límites del body, escucha en todas las interfaces, ficheros de BD o `.env` versionados (`git check-ignore`, `git ls-files`).
- Modo debug o mensajes verbosos en producción.

## A06 Vulnerable and Outdated Components

- `npm audit` del paquete (`npm audit -w <paquete> --json`; si falla por red, dilo). Distingue **producción** de **desarrollo** y si el código vulnerable es alcanzable.
- Dependencias directas desfasadas o sin mantenimiento.
- Dependencias declaradas y sin usar (superficie de ataque inútil, o falsa sensación de uso: p. ej. `dotenv` que nunca se importa).
- Lockfile presente y consistente.

## A07 Identification and Authentication Failures

- Política de contraseñas (longitud, tipo, comunes, igual al email).
- Fuerza bruta y credential stuffing: rate limit, bloqueo, retardos.
- Enumeración de usuarios (registro, login, tiempos de respuesta, 500 frente a 401).
- JWT: secreto por defecto, expiración larga, sin revocación, sin revalidar usuario o rol contra la BD, algoritmo no fijado.
- Credenciales por defecto (seed) y gestión de sesión en el cliente (`localStorage`).

## A08 Software and Data Integrity Failures

- Deserialización insegura de datos no confiables.
- Mass assignment: DTO construido con `req.body` completo en vez de campos explícitos.
- Confianza en datos del cliente que deberían venir del servidor (rol, precio, propietario).
- Integridad de la cadena de suministro: CI/CD ausente o sin `npm ci`, lockfile con `integrity`, scripts `postinstall`.

## A09 Security Logging and Monitoring Failures

- Eventos de seguridad sin registrar: login ok/ko, 401/403, altas, cambios de rol, borrados.
- Errores 500 que se descartan sin loguear; `catch` que se traga el error.
- Logs con datos sensibles (contraseñas, tokens) o scripts que imprimen credenciales.
- Ausencia de logger estructurado, identificador de petición, métricas o alertas.

## A10 Server-Side Request Forgery

- Peticiones salientes (`fetch`, `axios`, `http.request`, `got`, descargas de ficheros o imágenes) construidas con URLs o hosts del usuario.
- Campos de tipo URL guardados (p. ej. `logoUrl`) que el servidor luego resuelva o procese. Si solo se almacenan, es un riesgo latente (informativo), no SSRF.
- Si no hay ninguna petición saliente, di explícitamente que no hay SSRF y por qué.
