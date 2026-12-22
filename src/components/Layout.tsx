import type { ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { SyncBadge } from './SyncBadge';
import { useAuth } from '../context/AuthContext';
import { needsAttention, openBills } from '../lib/bills';
import { todayISO } from '../lib/dates';
import { useBills, useExpenses } from '../lib/hooks';
import { IconBack, IconCalendar, IconChart, IconHome, IconList, IconPlus, IconSettings } from './Icons';

interface Props {
  title: string;
  children: ReactNode;
  back?: boolean;
  actions?: ReactNode;
  hideNav?: boolean;
}

export function Layout({ title, children, back, actions, hideNav }: Props) {
  const navigate = useNavigate();
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-slate-50/90 pt-safe backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
        <div className="flex h-14 items-center gap-2 px-3">
          {back && (
            <button type="button" className="btn-ghost -ml-1 min-h-10 px-2" onClick={() => navigate(-1)} aria-label="Voltar">
              <IconBack />
            </button>
          )}
          <h1 className="flex-1 truncate text-lg font-bold">{title}</h1>
          {actions}
          <SyncBadge />
          {!back && (
            <Link to="/ajustes" className="btn-ghost -mr-1 min-h-10 px-2" aria-label="Ajustes">
              <IconSettings />
            </Link>
          )}
        </div>
      </header>
      <main className={`flex-1 px-3 py-4 ${hideNav ? '' : 'pb-28'}`}>{children}</main>
      {!hideNav && <BottomNav />}
    </div>
  );
}

function NavItem({ to, label, icon, badge = 0 }: { to: string; label: string; icon: ReactNode; badge?: number }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-xs font-medium ${
          isActive ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
        }`
      }
    >
      <span className="relative">
        {icon}
        {badge > 0 && (
          <span
            className="absolute -top-1 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[0.65rem] font-bold text-white"
            aria-label={`${badge} para pagar logo`}
          >
            {badge}
          </span>
        )}
      </span>
      {label}
    </NavLink>
  );
}

function BottomNav() {
  const { familyId } = useAuth();
  const bills = useBills(familyId);
  const expenses = useExpenses(familyId);
  const today = todayISO();
  // Contas atrasadas ou que vencem em até 3 dias.
  const urgent = bills && expenses ? openBills(bills, expenses, today).filter((i) => needsAttention(i, today)).length : 0;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 pb-safe backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
      <div className="mx-auto flex max-w-xl items-stretch">
        <NavItem to="/" label="Início" icon={<IconHome />} />
        <NavItem to="/historico" label="Histórico" icon={<IconList />} />
        <div className="flex flex-1 items-center justify-center">
          <Link
            to="/novo"
            aria-label="Novo gasto"
            className="-mt-7 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg ring-4 ring-slate-50 active:scale-95 dark:bg-emerald-500 dark:text-slate-950 dark:ring-slate-950"
          >
            <IconPlus width={32} height={32} strokeWidth={2.5} />
          </Link>
        </div>
        <NavItem to="/contas" label="Contas" icon={<IconCalendar />} badge={urgent} />
        <NavItem to="/relatorios" label="Relatórios" icon={<IconChart />} />
      </div>
    </nav>
  );
}
