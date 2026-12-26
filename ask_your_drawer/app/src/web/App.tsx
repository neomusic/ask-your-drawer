import { useState } from 'react';
import type { Product } from '../shared/api';
import logoUrl from './assets/icon.png';
import { AlertsView } from './components/AlertsView';
import { InventoryView } from './components/InventoryView';
import { MedicineDetailView } from './components/MedicineDetailView';
import { useSystemInfo } from './queries';

type Tab = 'inventory' | 'alerts';

/** `detail` sostituisce l'header/tab normali con l'header contestuale del prodotto. */
type View = { kind: 'tabs'; tab: Tab } | { kind: 'detail'; product: Product };

const TABS: ReadonlyArray<{ id: Tab; label: string }> = [
  { id: 'inventory', label: 'Inventario' },
  { id: 'alerts', label: 'Avvisi' },
];

export default function App() {
  const [view, setView] = useState<View>({ kind: 'tabs', tab: 'inventory' });
  const info = useSystemInfo();

  const subtitle = [
    info.data === undefined ? null : `v${info.data.version}`,
    info.data?.user.displayName ?? info.data?.user.username ?? null,
  ]
    .filter((part): part is string => part !== null)
    .join(' · ');

  if (view.kind === 'detail') {
    return (
      <div className="min-h-screen w-full max-w-2xl mx-auto px-page-margin py-gutter-lg flex flex-col gap-gutter-lg">
        <MedicineDetailView
          product={view.product}
          onBack={() => {
            setView({ kind: 'tabs', tab: 'inventory' });
          }}
        />
      </div>
    );
  }

  const tab = view.tab;

  return (
    <div className="min-h-screen w-full max-w-2xl mx-auto px-page-margin py-gutter-lg flex flex-col gap-gutter-lg">
      <header className="flex flex-col gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <img src={logoUrl} alt="" width={36} height={36} className="shrink-0" />
          <div>
            <h1 className="font-headline text-headline-lg text-on-surface">Ask Your Drawer</h1>
            {subtitle !== '' && <p className="text-label-sm text-on-surface-muted">{subtitle}</p>}
          </div>
        </div>

        <nav aria-label="Sezioni">
          <div
            role="tablist"
            aria-label="Sezioni"
            className="grid grid-cols-2 p-1 rounded-md bg-surface border border-outline gap-1"
          >
            {TABS.map((item) => {
              const active = item.id === tab;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setView({ kind: 'tabs', tab: item.id });
                  }}
                  className={
                    active
                      ? 'flex items-center justify-center min-h-[40px] px-4 py-2 rounded-sm bg-accent text-on-accent font-body text-body-md font-medium transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary'
                      : 'flex items-center justify-center min-h-[40px] px-4 py-2 rounded-sm bg-transparent text-on-surface-muted hover:text-on-surface font-body text-body-md font-medium transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary'
                  }
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      <main className="flex flex-col gap-gutter-lg">
        {tab === 'inventory' ? (
          <InventoryView
            onOpenDetail={(product) => {
              setView({ kind: 'detail', product });
            }}
          />
        ) : (
          <AlertsView />
        )}
      </main>
    </div>
  );
}
