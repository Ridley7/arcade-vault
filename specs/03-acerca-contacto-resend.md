# SPEC 03 — Página Acerca de con formulario de contacto vía Resend

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02
> **Fecha:** 2026-12-09
> **Objetivo:** Implementar en `/acerca` la página de `references/templates/home-about/about.jsx`, enlazarla en el Nav y enviar el formulario de contacto por correo con Resend.

## Por qué existe este spec

SPEC 02 trasladó la Home y dejó fuera explícitamente la página Acerca de, su formulario y el link "Acerca de" del Nav.
La plantilla simula el envío del formulario en cliente; aquí el envío es real.
El mensaje llega por correo al equipo mediante Resend, con la API key ya presente en `.env.local`.
La plantilla no define estados de envío en curso, error de servidor ni errores por campo; este spec los añade respetando la estética terminal.

## Alcance

**Dentro:**

- Nueva ruta `/acerca` con las secciones de `about.jsx`, en este orden:
  - Hero: kicker "▸ ACERCA DE", título "ACERCA DE ARCADE VAULT", párrafo de misión.
  - Fila de 3 highlights con iconos pixel (HEART magenta, BROWSER cyan, PLANT green).
  - Divider decorativo (`.about-divider.reveal`) con 24 píxeles parpadeantes, `aria-hidden="true"`.
  - Sección contacto (`.reveal`): kicker "▸ CONTACTO", título "CONTÁCTANOS", subtítulo, 3 tips con LED, formulario.
- Formulario con campos NOMBRE, CORREO ELECTRÓNICO, MENSAJE y botón "▶  ENVIAR MENSAJE".
- Envío mediante Server Action (`useActionState`) que llama a Resend con el SDK `resend`.
- Un único correo en texto plano al buzón del equipo, con `replyTo` = correo del usuario.
- Remitente y destinatario en variables de entorno (`.env.local`); `.env.template` documenta las claves sin valores secretos.
- Validación en cliente (campos vacíos → shake, sin enviar) y revalidación en servidor (vacíos, formato de email, longitudes).
- Errores de validación del servidor: shake + mensaje magenta bajo el campo inválido; valores conservados.
- Estado de envío: botón deshabilitado con texto "▶  TRANSMITIENDO…".
- Éxito: terminal "VAULT-OS // TERMINAL" de la plantilla con "GRACIAS, {NOMBRE}." y botón "ENVIAR OTRO MENSAJE".
- Error de envío (Resend falla o falta configuración): terminal con líneas `[ERR]` en magenta y botón "REINTENTAR" que vuelve al formulario con lo escrito.
- Honeypot anti-spam: campo oculto `website`; si viene relleno, se responde éxito sin enviar.
- Nav: link "Acerca de" (`/acerca`) tras "Salón de la Fama" en escritorio y panel móvil.
- Animación `.reveal` reutilizando `app/components/home/Reveal.tsx`.
- Portar a `app/globals.css` las clases de About/contacto de la plantilla.

**Fuera de alcance (para futuros specs):**

- Correo de confirmación/acuse al usuario (requiere dominio verificado en Resend).
- Dominio propio verificado en Resend; se usa el remitente sandbox `onboarding@resend.dev`.
- Plantilla HTML del correo.
- Rate limiting, CAPTCHA o cualquier anti-spam distinto del honeypot.
- Guardar los mensajes en base de datos o `localStorage`.
- Componentes del gamepad (`gp-*`, `dp-*`) y resto de estilos de la plantilla no usados por About.
- Mover `Reveal.tsx` fuera de `app/components/home/`.
- Tests automatizados.

## Modelo de datos

### Variables de entorno

```bash
# .env.local (no se commitea; ya contiene RESEND_API_KEY)
RESEND_API_KEY=re_...
CONTACT_TO_EMAIL=metadridley7@gmail.com
CONTACT_FROM_EMAIL="Arcade Vault <onboarding@resend.dev>"
```

`.env.template` añade `CONTACT_TO_EMAIL=` y `CONTACT_FROM_EMAIL="Arcade Vault <onboarding@resend.dev>"`, sin la API key ni el correo real.

### `app/lib/contact.ts` (nuevo)

```ts
export type ContactField = "name" | "email" | "msg";

export interface ContactValues {
  name: string;
  email: string;
  msg: string;
}

export type ContactState =
  | { status: "idle" }
  | { status: "invalid"; errors: Partial<Record<ContactField, string>>; values: ContactValues }
  | { status: "error"; values: ContactValues }
  | { status: "sent"; name: string };

export const CONTACT_LIMITS = { name: 80, email: 254, msg: 2000 } as const;

export function validateContact(values: ContactValues): Partial<Record<ContactField, string>>;
```

Reglas de `validateContact` (sobre valores con `trim()`):

- Vacío → `"CAMPO OBLIGATORIO"`.
- Email sin forma `algo@algo.algo` (regex simple `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`) → `"CORREO NO VÁLIDO"`.
- Longitud mayor que `CONTACT_LIMITS[campo]` → `"MÁXIMO N CARACTERES"`.

### `app/acerca/actions.ts` (nuevo, `"use server"`)

```ts
export async function sendContact(prev: ContactState, formData: FormData): Promise<ContactState>;
```

- Lee `name`, `email`, `msg`, `website` de `FormData`.
- `website` no vacío → devuelve `{ status: "sent", name }` sin llamar a Resend.
- Errores de `validateContact` → `{ status: "invalid", errors, values }`.
- Falta alguna env var, o Resend devuelve `error` o lanza → `console.error` en servidor y `{ status: "error", values }`. Nunca lanza.
- OK → `{ status: "sent", name }`.

Correo enviado:

- `from`: `CONTACT_FROM_EMAIL`.
- `to`: `CONTACT_TO_EMAIL`.
- `replyTo`: email del usuario.
- `subject`: `[ARCADE VAULT] Contacto de <nombre>`.
- `text`: `Nombre: …`, `Correo: …`, línea en blanco, mensaje.

### Datos estáticos de la página

Los 3 highlights se definen como constante local en `app/acerca/page.tsx`, textos copiados literalmente de `about.jsx`.
No se crea archivo en `app/data/`.

## Estructura de archivos

```
app/
  acerca/
    page.tsx              (nuevo: server component, metadata, hero + highlights + divider + sección contacto)
    actions.ts            (nuevo: "use server", sendContact)
  lib/
    contact.ts            (nuevo: tipos, límites, validateContact)
  components/
    Nav.tsx               (modifica: link "Acerca de" en escritorio y panel móvil)
    about/
      HighlightIcon.tsx   (nuevo: server, iconos HEART/BROWSER/PLANT)
      ContactForm.tsx     (nuevo: "use client", useActionState, shake, terminales éxito/error)
  globals.css             (modifica: clases About/contacto)
.env.local                (modifica: CONTACT_TO_EMAIL, CONTACT_FROM_EMAIL)
.env.template             (modifica: claves nuevas sin valores secretos)
package.json              (modifica: dependencia resend)
```

Estilos a portar desde `references/templates/home-about/styles.css`:

- `about`, `about-hero`, `about-title`, `about-mission`, `about-divider`, `about-contact`.
- `highlight-row`, `highlight` (+ `.cyan/.magenta/.green`), `hl-icon`, `hl-text`.
- `div-bar`, `div-pixels` y `@keyframes pxblink`.
- `contact-*`, `tip`, `tip-led` (+ `.y/.m`), `@keyframes shake`.
- `btn.press`, `terminal-success`, `term-bar`, `dot` (+ `.r/.y/.g`), `term-title`, `term-body`, `line`, `prompt`, `dim`, `success`, `caret`.
- Sus `@media`.

Reglas de portado:

- Grep de cada selector en `globals.css` antes de portarlo; si existe, se conserva el actual.
- Clases nuevas no presentes en la plantilla: `.term-body .err` (magenta) y `.field-error` (texto magenta, fuente mono 10px).
- Honeypot oculto con utilidades Tailwind (`absolute -left-[9999px]`), `tabIndex={-1}`, `autoComplete="off"`, `aria-hidden="true"`.
- Inline styles de la plantilla (`width: 100%`, `marginTop: 18`) → utilidades Tailwind; `animationDelay`/`transitionDelay` dinámicos se mantienen en `style`.

## Comportamiento del formulario

- Submit con algún campo vacío (tras `trim`) → `preventDefault`, shake 400 ms, no se llama a la action.
- Durante el envío (`isPending`) → botón `disabled` con "▶  TRANSMITIENDO…".
- `invalid` → shake + `.field-error` bajo cada campo con error; inputs con los valores devueltos.
- `sent` → terminal de éxito de la plantilla (líneas `[OK]` y "MENSAJE RECIBIDO. TE RESPONDEREMOS PRONTO. GRACIAS, {NOMBRE}.").
- `error` → terminal con: `[OK] Conectando con servidor…`, `[ERR] Transmisión fallida.` y `> NO SE PUDO ENVIAR EL MENSAJE. INTÉNTALO DE NUEVO.` en magenta, botón "REINTENTAR".
- "REINTENTAR" → vuelve al formulario con los valores de `error.values`.
- "ENVIAR OTRO MENSAJE" → formulario vacío (remontando `ContactForm` con un `key` nuevo para resetear `useActionState`).

## Plan de implementación

1. `npm i resend`. Añadir `CONTACT_TO_EMAIL` y `CONTACT_FROM_EMAIL` a `.env.local` y las claves (sin secretos) a `.env.template`. La app sigue compilando.
2. Portar a `app/globals.css` las clases listadas en "Estilos", más `.term-body .err` y `.field-error`. Las rutas existentes no cambian visualmente.
3. Crear `HighlightIcon.tsx` y `app/acerca/page.tsx` con hero, highlights, divider y la columna izquierda de contacto (intro + tips). Montar `Reveal`. Añadir `metadata` (`title: "Acerca de · Arcade Vault"`). `/acerca` se ve sin formulario.
4. Añadir link "Acerca de" (`/acerca`) en `Nav.tsx`, escritorio y panel móvil, tras "Salón de la Fama". Activo en `/acerca`.
5. Crear `app/lib/contact.ts` (tipos, límites, `validateContact`) y `app/acerca/actions.ts` (`sendContact` con honeypot, validación y Resend). `npx tsc --noEmit` pasa.
6. Crear `ContactForm.tsx` con campos, honeypot, validación de vacíos con shake, `useActionState(sendContact)`, estado pending y errores por campo. Montarlo en la columna derecha de `/acerca`.
7. Añadir a `ContactForm` las terminales de éxito y error, "ENVIAR OTRO MENSAJE" y "REINTENTAR". `npm run lint` y `npm run build` pasan.

## Criterios de aceptación

- [ ] `npm run build` termina sin errores de tipos ni de build.
- [ ] `npm run lint` termina sin errores.
- [ ] `resend` aparece en `dependencies` de `package.json`.
- [ ] `.env.template` contiene `RESEND_API_KEY=`, `CONTACT_TO_EMAIL=` y `CONTACT_FROM_EMAIL=` y no contiene la API key ni `metadridley7@gmail.com`.
- [ ] `git status` no muestra `.env.local` como archivo a commitear.
- [ ] La consola del navegador no muestra errores ni warnings de hydration en `/acerca`.
- [ ] `/acerca` muestra "ACERCA DE ARCADE VAULT", 3 highlights con icono, el divider y "CONTÁCTANOS" con 3 tips.
- [ ] El divider tiene `aria-hidden="true"` y 24 píxeles.
- [ ] El divider y la sección de contacto empiezan ocultos y aparecen al hacer scroll.
- [ ] El Nav muestra "Inicio", "Biblioteca", "Salón de la Fama" y "Acerca de" en escritorio y en el panel móvil.
- [ ] En `/acerca` solo "Acerca de" está activo; click en "Acerca de" desde `/` navega a `/acerca`.
- [ ] Enviar con algún campo vacío produce shake y no hace ninguna petición de Server Action (pestaña Network).
- [ ] Enviar con correo `a@b` muestra "CORREO NO VÁLIDO" bajo el campo, hace shake y conserva nombre y mensaje.
- [ ] Mientras se envía, el botón muestra "▶  TRANSMITIENDO…" y está deshabilitado.
- [ ] Un envío válido muestra la terminal "VAULT-OS // TERMINAL" con "GRACIAS, {NOMBRE}." en mayúsculas.
- [ ] Un envío válido entrega un correo en `metadridley7@gmail.com` con asunto `[ARCADE VAULT] Contacto de <nombre>`, el nombre, correo y mensaje en el cuerpo, y "Responder" dirigido al correo del usuario.
- [ ] "ENVIAR OTRO MENSAJE" muestra el formulario vacío.
- [ ] Con `RESEND_API_KEY` vacía en `.env.local`, un envío válido muestra la terminal de error con `[ERR]`, y "REINTENTAR" vuelve al formulario con los valores escritos.
- [ ] Rellenando el honeypot `website` (vía DevTools), el envío muestra éxito y no llega ningún correo.
- [ ] A 375px de ancho `/acerca` no tiene scroll horizontal; highlights y grilla de contacto pasan a 1 columna.

## Decisiones

- **Sí:** ruta `/acerca`. Coherente con `/juegos` y `/salon`. **No:** `/about`, rompe la convención en español.
- **Sí:** Server Action + `useActionState`. Idiomático en Next 16, sin endpoint público. **No:** Route Handler `/api/contacto`; más código sin otro consumidor.
- **Sí:** solo un correo al equipo. **No:** acuse al usuario; el sandbox de Resend solo entrega al correo de la cuenta.
- **Sí:** from/to en env vars dentro de `.env.local` existente. Cambiar destinatario no requiere tocar código.
- **Sí:** remitente `onboarding@resend.dev`. **No:** dominio propio en este spec.
- **Sí:** SDK `resend` con correo en texto plano. **No:** HTML (obliga a escapar input y maquetar). **No:** `fetch` REST manual.
- **Sí:** validación manual cliente + servidor, sin dependencias. **No:** `zod`; una librería para 3 campos.
- **Sí:** honeypot con respuesta de éxito falsa, para no dar pistas al bot. **No:** rate limit en memoria; poco fiable en serverless.
- **Sí:** terminal de error con "REINTENTAR", coherente con la terminal de éxito.
- **Sí:** errores por campo en magenta + shake. **No:** solo shake; el usuario no sabría qué corregir.
- **Sí:** la action nunca lanza; devuelve `ContactState`. Evita el error boundary de Next ante fallos de Resend.
- **Sí:** reutilizar `app/components/home/Reveal.tsx` sin moverlo; moverlo no aporta en este spec.
- **Sí:** tipos y validación en `app/lib/contact.ts`, porque un archivo `"use server"` solo puede exportar funciones async.
- **Sí:** highlights como constante local de la página. **No:** `app/data/about.ts`; 3 textos que no vendrán de base de datos.
- **No:** gamepad (`gp-*`, `dp-*`); no lo usa About.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El sandbox de Resend solo entrega al correo de la cuenta Resend; si no es `metadridley7@gmail.com`, Resend devuelve error | Verificar antes del paso 5 que la cuenta Resend usa ese correo; si no, la terminal de error se muestra y `console.error` registra el motivo. |
| API key filtrada al cliente o al repo | Solo se lee en `actions.ts` (servidor), sin prefijo `NEXT_PUBLIC_`; `.env*` está en `.gitignore` salvo `.env.template`. |
| Bots enviando spam al buzón | Honeypot `website`; si no basta, rate limit/CAPTCHA en otro spec. |
| Clases de la plantilla colisionan con `globals.css` (`kicker`, `field`, `line`, `dot`, `success`) | Grep de cada selector antes de portarlo; los genéricos se portan anidados (`.term-body .line`, `.term-bar .dot`) como en la plantilla. |
| `useActionState` no se resetea tras éxito | "ENVIAR OTRO MENSAJE" remonta `ContactForm` con `key` nuevo. |
| Inyección de cabeceras vía nombre en el asunto | Nombre con `trim()`, máximo 80 caracteres y saltos de línea eliminados antes de usarlo en `subject`. |

## Lo que **no** entra en este spec

- Correo de confirmación al usuario.
- Dominio verificado y plantilla HTML del correo.
- Rate limiting o CAPTCHA.
- Persistencia de mensajes.
- Gamepad y restyling de otras pantallas.
- Tests automatizados.

Cada uno, si llega, va en su propio spec.
