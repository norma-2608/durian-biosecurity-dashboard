"use client"; // Error boundaries must be client components.

import Link from "next/link";
import { useEffect } from "react";

type ErrorPageProps = {
  error: unknown;
  retry: () => void;
};

// Plain-language message on screen; the technical detail goes to the console only.
export default function ErrorPage({ error, retry }: ErrorPageProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-4 py-12">
      <p className="text-sm font-bold tracking-[0.2em] text-forest-700">
        DURIAN BIOSECURITY
      </p>
      <h1 className="mt-3 text-2xl font-bold text-stone-900">
        Something went wrong
      </h1>
      <p className="mt-2 text-stone-600">
        This page couldn&apos;t be shown just now. Please try again. If the
        problem continues, come back later.
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={() => retry()}
          className="rounded-md bg-forest-800 px-4 py-2 font-semibold text-white hover:bg-forest-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-800"
        >
          Try again
        </button>
        <Link href="/" className="font-semibold text-forest-800 underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-800">
          Back to the dashboard
        </Link>
      </div>
    </main>
  );
}
