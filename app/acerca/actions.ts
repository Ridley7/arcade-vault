"use server";

import { Resend } from "resend";
import { validateContact, type ContactState, type ContactValues } from "@/app/lib/contact";

const field = (formData: FormData, key: string) => {
  const v = formData.get(key);
  return typeof v === "string" ? v : "";
};

// Nunca lanza: cualquier fallo se traduce a un ContactState.
export async function sendContact(_prev: ContactState, formData: FormData): Promise<ContactState> {
  const values: ContactValues = {
    name: field(formData, "name"),
    email: field(formData, "email"),
    msg: field(formData, "msg"),
  };

  // Honeypot: un bot lo rellena; se finge éxito sin enviar nada.
  if (field(formData, "website").trim()) {
    return { status: "sent", name: values.name.trim() };
  }

  const errors = validateContact(values);
  if (Object.keys(errors).length > 0) {
    return { status: "invalid", errors, values };
  }

  const name = values.name.trim().replace(/[\r\n]+/g, " ");
  const email = values.email.trim();
  const msg = values.msg.trim();

  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;
  const from = process.env.CONTACT_FROM_EMAIL;
  if (!apiKey || !to || !from) {
    console.error("[contacto] Falta configuración: RESEND_API_KEY, CONTACT_TO_EMAIL o CONTACT_FROM_EMAIL");
    return { status: "error", values };
  }

  try {
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from,
      to,
      replyTo: email,
      subject: `[ARCADE VAULT] Contacto de ${name}`,
      text: `Nombre: ${name}\nCorreo: ${email}\n\n${msg}`,
    });
    if (error) {
      console.error("[contacto] Resend devolvió error:", error);
      return { status: "error", values };
    }
  } catch (err) {
    console.error("[contacto] Error enviando con Resend:", err);
    return { status: "error", values };
  }

  return { status: "sent", name };
}
