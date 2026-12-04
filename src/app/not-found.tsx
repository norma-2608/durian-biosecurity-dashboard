import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found | Durian Biosecurity Dashboard",
};

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-4 py-12">
      <p className="text-sm font-bold tracking-[0.2em] text-forest-700">
        DURIAN BIOSECURITY
      </p>
      <h1 className="mt-3 text-2xl font-bold text-stone-900">
        Page not found
      </h1>
      <p className="mt-2 text-stone-600">
        We couldn&apos;t find the page you were looking for. It may have moved,
        or the address may be mistyped.
      </p>
      <p className="mt-6">
        <Link
          href="/"
          className="inline-block rounded-md bg-forest-800 px-4 py-2 font-semibold text-white hover:bg-forest-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-800"
        >
          Back to the dashboard
        </Link>
      </p>
    </main>
  );
}
