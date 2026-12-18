import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center p-8 text-center">
      <div>
        <p className="eyebrow">404 · no signal</p>
        <h1 className="mt-3 font-display text-5xl">Nothing on the radar here.</h1>
        <Link href="/" className="btn-accent mt-6">Back to the radar</Link>
      </div>
    </main>
  );
}
