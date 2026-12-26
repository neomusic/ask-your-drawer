import { useState } from 'react';
import logoUrl from './assets/icon.png';
import { api } from './api';
import { AlertsView } from './components/AlertsView';
import { InventoryView } from './components/InventoryView';
import { useResource } from './hooks/useResource';

type Tab = 'inventory' | 'alerts';

const TABS: ReadonlyArray<{ id: Tab; label: string }> = [
  { id: 'inventory', label: 'Inventario' },
  { id: 'alerts', label: 'Avvisi' },
];

export default function App() {
  const [tab, setTab] = useState<Tab>('inventory');
  const info = useResource('info', () => api.info());

  const subtitle = [
    info.data === null ? null : `v${info.data.version}`,
    info.data?.user.displayName ?? info.data?.user.username ?? null,
  ]
    .filter((part): part is string => part !== null)
    .join(' · ');

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <img src={logoUrl} alt="" width={36} height={36} />
          </span>
          <div>
            <h1>Ask Your Drawer</h1>
            <p className="brand-meta">
              {subtitle === '' ? ' ' : subtitle} · <a href="diag/camera-test">Test fotocamera</a>
            </p>
          </div>
        </div>

        <nav className="tabs" aria-label="Sezioni">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={item.id === tab ? 'tab tab-active' : 'tab'}
              aria-current={item.id === tab ? 'page' : undefined}
              onClick={() => {
                setTab(item.id);
              }}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="app-main">{tab === 'inventory' ? <InventoryView /> : <AlertsView />}</main>
    </div>
  );
}
