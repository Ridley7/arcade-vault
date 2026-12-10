// Teclas que desplazan la página: hay que cancelarlas mientras se juega
export const SCROLL_KEYS: ReadonlySet<string> = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Space",
]);

// La pulsación no es para el juego: atajo del navegador o escritura en un campo
export function isForeignKey(e: KeyboardEvent) {
  if (e.ctrlKey || e.altKey || e.metaKey) return true;
  const { target } = e;
  return target instanceof HTMLElement && (target.isContentEditable || target.matches("input, textarea, select"));
}
