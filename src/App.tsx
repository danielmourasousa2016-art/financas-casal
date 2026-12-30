import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { supabaseMissingConfig } from './lib/supabase';
import AuthPage from './pages/AuthPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import FamilySetupPage from './pages/FamilySetupPage';
import HomePage from './pages/HomePage';
import ExpenseFormPage from './pages/ExpenseFormPage';
import HistoryPage from './pages/HistoryPage';
import ReportsPage from './pages/ReportsPage';
import SettingsPage from './pages/SettingsPage';
import CategoriesPage from './pages/CategoriesPage';
import FamilyPage from './pages/FamilyPage';
import IncomeFormPage from './pages/IncomeFormPage';
import IncomesPage from './pages/IncomesPage';
import BillsPage from './pages/BillsPage';
import BillFormPage from './pages/BillFormPage';
import BankPage from './pages/BankPage';

export default function App() {
  const { loading, session, profile } = useAuth();

  if (supabaseMissingConfig) {
    return (
      <div className="mx-auto max-w-md p-6">
        <div className="error-box">
          <p className="font-semibold">O app ainda não foi configurado.</p>
          <p className="mt-1">
            Faltam as variáveis <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code>. Veja o passo a passo no
            arquivo <code>docs/GUIA.md</code>.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-slate-500" role="status">
        Carregando…
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/redefinir-senha" element={<ResetPasswordPage />} />
      {!session ? (
        <Route path="*" element={<AuthPage />} />
      ) : !profile?.family_id ? (
        <Route path="*" element={<FamilySetupPage />} />
      ) : (
        <>
          <Route path="/" element={<HomePage />} />
          <Route path="/novo" element={<ExpenseFormPage />} />
          <Route path="/gasto/:id" element={<ExpenseFormPage />} />
          <Route path="/entradas" element={<IncomesPage />} />
          <Route path="/entrada/nova" element={<IncomeFormPage />} />
          <Route path="/entrada/:id" element={<IncomeFormPage />} />
          <Route path="/contas" element={<BillsPage />} />
          <Route path="/conta/nova" element={<BillFormPage />} />
          <Route path="/conta/:id" element={<BillFormPage />} />
          <Route path="/banco" element={<BankPage />} />
          <Route path="/historico" element={<HistoryPage />} />
          <Route path="/relatorios" element={<ReportsPage />} />
          <Route path="/ajustes" element={<SettingsPage />} />
          <Route path="/ajustes/categorias" element={<CategoriesPage />} />
          <Route path="/ajustes/familia" element={<FamilyPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </>
      )}
    </Routes>
  );
}
