"use client";

import { useActionState, useState, type FormEvent } from "react";
import { sendContact } from "@/app/acerca/actions";
import type { ContactField, ContactState, ContactValues } from "@/app/lib/contact";

const EMPTY: ContactValues = { name: "", email: "", msg: "" };
const IDLE: ContactState = { status: "idle" };

// Remonta el formulario con un `key` nuevo para resetear useActionState
// ("ENVIAR OTRO MENSAJE" → vacío, "REINTENTAR" → con los valores escritos).
export function ContactForm() {
  const [mount, setMount] = useState({ key: 0, values: EMPTY });
  const remount = (values: ContactValues) => setMount((m) => ({ key: m.key + 1, values }));
  return <ContactFormInner key={mount.key} initialValues={mount.values} onRemount={remount} />;
}

function TermBar() {
  return (
    <div className="term-bar">
      <span className="dot r" />
      <span className="dot y" />
      <span className="dot g" />
      <span className="term-title">VAULT-OS // TERMINAL</span>
    </div>
  );
}

function ContactFormInner({
  initialValues,
  onRemount,
}: {
  initialValues: ContactValues;
  onRemount: (values: ContactValues) => void;
}) {
  const [form, setForm] = useState<ContactValues>(initialValues);
  const [shake, setShake] = useState(false);

  const triggerShake = () => {
    setShake(true);
    setTimeout(() => setShake(false), 400);
  };

  const [state, formAction, isPending] = useActionState(async (prev: ContactState, formData: FormData) => {
    const result = await sendContact(prev, formData);
    if (result.status === "invalid") triggerShake();
    return result;
  }, IDLE);

  // Validación de vacíos en cliente: si falla, no se llama a la action.
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    if (!form.name.trim() || !form.email.trim() || !form.msg.trim()) {
      e.preventDefault();
      triggerShake();
    }
  };

  const errors = state.status === "invalid" && !isPending ? state.errors : {};
  const set = (field: ContactField) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));
  const errorProps = (field: ContactField) =>
    errors[field] ? { "aria-invalid": true, "aria-describedby": `contact-${field}-error` } : {};
  const fieldError = (field: ContactField) =>
    errors[field] ? (
      <span id={`contact-${field}-error`} className="field-error">
        {errors[field]}
      </span>
    ) : null;

  if (state.status === "sent") {
    return (
      <div className="contact-form">
        <div className="terminal-success">
          <TermBar />
          <div className="term-body">
            <div className="line">
              <span className="prompt">vault@arcade:~$</span> ./send_message --to=team
            </div>
            <div className="line dim">[OK] Conectando con servidor…</div>
            <div className="line dim">[OK] Validando contenido…</div>
            <div className="line dim">[OK] Transmitiendo paquete…</div>
            <div className="line success">
              &gt; MENSAJE RECIBIDO. TE RESPONDEREMOS PRONTO. GRACIAS, {state.name.toUpperCase()}.
              <span className="caret">_</span>
            </div>
            <div className="mt-[18px]">
              <button className="btn ghost" type="button" onClick={() => onRemount(EMPTY)}>
                ENVIAR OTRO MENSAJE
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (state.status === "error") {
    const { values } = state;
    return (
      <div className="contact-form" role="alert">
        <div className="terminal-success">
          <TermBar />
          <div className="term-body">
            <div className="line">
              <span className="prompt">vault@arcade:~$</span> ./send_message --to=team
            </div>
            <div className="line dim">[OK] Conectando con servidor…</div>
            <div className="line err">[ERR] Transmisión fallida.</div>
            <div className="line err">
              &gt; NO SE PUDO ENVIAR EL MENSAJE. INTÉNTALO DE NUEVO.
              <span className="caret">_</span>
            </div>
            <div className="mt-[18px]">
              <button className="btn ghost" type="button" onClick={() => onRemount(values)}>
                REINTENTAR
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form className={"contact-form" + (shake ? " shake" : "")} action={formAction} onSubmit={onSubmit}>
      <div className="field">
        <label htmlFor="contact-name">NOMBRE</label>
        <input id="contact-name" name="name" value={form.name} onChange={set("name")} placeholder="px_kai" {...errorProps("name")} />
        {fieldError("name")}
      </div>
      <div className="field">
        <label htmlFor="contact-email">CORREO ELECTRÓNICO</label>
        <input
          id="contact-email"
          name="email"
          type="email"
          value={form.email}
          onChange={set("email")}
          placeholder="jugador@vault.gg"
          {...errorProps("email")}
        />
        {fieldError("email")}
      </div>
      <div className="field">
        <label htmlFor="contact-msg">MENSAJE</label>
        <textarea
          id="contact-msg"
          name="msg"
          rows={5}
          value={form.msg}
          onChange={set("msg")}
          placeholder="Cuéntanos qué tienes en mente…"
          {...errorProps("msg")}
        />
        {fieldError("msg")}
      </div>

      {/* Honeypot anti-spam: invisible para personas, los bots lo rellenan. */}
      <div className="absolute -left-[9999px]" aria-hidden="true">
        <input name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>

      <button className="btn xl press w-full" type="submit" disabled={isPending}>
        {isPending ? "▶  TRANSMITIENDO…" : "▶  ENVIAR MENSAJE"}
      </button>
    </form>
  );
}
