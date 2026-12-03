import Link from "next/link";

export default function NotFound() {
  return (
    <section className="fade-in mx-auto flex max-w-[720px] flex-col items-center gap-6 px-6 py-24 text-center">
      <div className="pixel neon-magenta flicker text-[clamp(48px,10vw,96px)]">404</div>
      <h1 className="pixel neon-cyan m-0 text-[clamp(14px,2.4vw,20px)] tracking-[0.12em]">
        GAME OVER · JUEGO NO ENCONTRADO
      </h1>
      <p className="m-0 text-ink-dim">
        Este cartucho no está en el vault. Puede que se haya borrado o que nunca existiera.
      </p>
      <Link href="/" className="btn lg mt-4">
        VOLVER AL VAULT
      </Link>
    </section>
  );
}
