import Link from "next/link";

type ActivePage = "dashboard" | "data-map";

type Tab = {
  id: ActivePage;
  label: string;
  href: string;
};

// T14 adds the Data Map tab as one more entry in this list.
const TABS: Tab[] = [{ id: "dashboard", label: "Risk Dashboard", href: "/" }];

type SiteHeaderProps = {
  active: ActivePage;
};

export function SiteHeader({ active }: SiteHeaderProps) {
  return (
    <header className="bg-forest-800 text-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-3 sm:px-6">
        <p className="text-sm font-bold tracking-[0.2em]">DURIAN BIOSECURITY</p>

        <nav aria-label="Main">
          <ul className="flex gap-1">
            {TABS.map((tab) => {
              const isActive = tab.id === active;
              return (
                <li key={tab.id}>
                  <Link
                    href={tab.href}
                    aria-current={isActive ? "page" : undefined}
                    className={
                      isActive
                        ? "block rounded-md bg-white px-3 py-1.5 text-sm font-semibold text-forest-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                        : "block rounded-md px-3 py-1.5 text-sm font-medium text-forest-100 hover:bg-forest-700 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                    }
                  >
                    {tab.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* The right side of the band is kept free for the signed-in user and Sign out (T13). */}
      </div>
    </header>
  );
}
