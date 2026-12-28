// Mando táctil (SPEC 14): los botones despachan KeyboardEvent sintéticos en window,
// que los motores reciben igual que el teclado (isForeignKey da false: window no es HTMLElement)

export type PadDir = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";
export type PadSlot = "top" | "right" | "bottom" | "left"; // posición en el rombo

export interface TouchButton {
  slot: PadSlot;
  label: string; // texto del botón, pixel, mayúsculas
  code: string; // e.code que despacha, p. ej. "Space", "KeyM", "ArrowUp"
}

export interface TouchControls {
  dpad: PadDir[]; // flechas visibles de la cruceta
  buttons: TouchButton[]; // 0–4, slots sin repetir
  controls: { keys: string; action: string }[]; // textos de la pantalla previa en táctil
}

export const REPEAT_DELAY_MS = 200; // primera repetición
export const REPEAT_INTERVAL_MS = 50; // siguientes

// e.key de cada e.code; las flechas usan el mismo nombre
const KEY_OF_CODE: Record<string, string> = {
  Space: " ",
  KeyM: "m",
};

function keyOf(code: string) {
  return KEY_OF_CODE[code] ?? code;
}

function dispatch(type: "keydown" | "keyup", code: string, repeat: boolean) {
  window.dispatchEvent(
    new KeyboardEvent(type, { code, key: keyOf(code), repeat, bubbles: true, cancelable: true }),
  );
}

export function pressKey(code: string, repeat: boolean) {
  dispatch("keydown", code, repeat);
}

export function releaseKey(code: string) {
  dispatch("keyup", code, false);
}
