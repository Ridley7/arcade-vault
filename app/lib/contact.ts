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

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FIELDS: ContactField[] = ["name", "email", "msg"];

// Valida sobre valores con trim(); devuelve un mensaje por campo inválido.
export function validateContact(values: ContactValues): Partial<Record<ContactField, string>> {
  const errors: Partial<Record<ContactField, string>> = {};
  for (const field of FIELDS) {
    const v = values[field].trim();
    if (!v) errors[field] = "CAMPO OBLIGATORIO";
    else if (field === "email" && !EMAIL_RE.test(v)) errors[field] = "CORREO NO VÁLIDO";
    else if (v.length > CONTACT_LIMITS[field]) errors[field] = `MÁXIMO ${CONTACT_LIMITS[field]} CARACTERES`;
  }
  return errors;
}
