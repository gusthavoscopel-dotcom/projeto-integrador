import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import type { Permission, UserRole } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { AppLayout } from '@/components/layout/AppLayout';
import { Spinner } from '@/components/ui';
import { ForbiddenPage } from '@/pages/System/ForbiddenPage';
import { NotFoundPage } from '@/pages/System/NotFoundPage';
import { LoginPage } from '@/pages/System/LoginPage';

// Cada módulo é carregado sob demanda para deixar a abertura do sistema leve.
const DashboardPage = lazy(() => import('@/pages/Dashboard/DashboardPage'));
const EmployeesPage = lazy(() => import('@/pages/Employees/EmployeesPage'));
const DepartmentsPage = lazy(() => import('@/pages/Departments/DepartmentsPage'));
const EquipmentPage = lazy(() => import('@/pages/Equipment/EquipmentPage'));
const TicketsPage = lazy(() => import('@/pages/Tickets/TicketsPage'));
const NewTicketPage = lazy(() => import('@/pages/Tickets/NewTicketPage'));
const TicketDetailPage = lazy(() => import('@/pages/Tickets/TicketDetailPage'));
const ServicePage = lazy(() => import('@/pages/Service/ServicePage'));
const ReportsPage = lazy(() => import('@/pages/Reports/ReportsPage'));
const SettingsPage = lazy(() => import('@/pages/Settings/SettingsPage'));
const UsersPage = lazy(() => import('@/pages/Users/UsersPage'));
const CategoriesPage = lazy(() => import('@/pages/Categories/CategoriesPage'));
const ProfilePage = lazy(() => import('@/pages/Profile/ProfilePage'));

/** Protege a rota por permissão e/ou perfil. Mostra "acesso restrito" em vez de redirecionar. */
function Guard({ permission, roles, children }: { permission?: Permission; roles?: UserRole[]; children: ReactNode }) {
  const { can, user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if ((permission && !can(permission)) || (roles && !roles.includes(user.role))) return <ForbiddenPage />;
  return <>{children}</>;
}

function PageFallback() {
  return (
    <div className="flex h-[50vh] items-center justify-center">
      <Spinner />
    </div>
  );
}

export function AppRoutes() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="funcionarios" element={<Guard permission="employees.manage"><EmployeesPage /></Guard>} />
          <Route path="departamentos" element={<Guard permission="departments.manage"><DepartmentsPage /></Guard>} />
          <Route path="equipamentos" element={<Guard permission="equipment.view"><EquipmentPage /></Guard>} />
          <Route path="chamados" element={<TicketsPage />} />
          <Route path="chamados/novo" element={<Guard permission="tickets.create"><NewTicketPage /></Guard>} />
          <Route path="chamados/:id" element={<TicketDetailPage />} />
          <Route path="atendimentos" element={<Guard permission="tickets.attend"><ServicePage /></Guard>} />
          <Route path="relatorios" element={<Guard permission="reports.view"><ReportsPage /></Guard>} />
          <Route path="usuarios" element={<Guard permission="users.manage"><UsersPage /></Guard>} />
          <Route path="categorias" element={<Guard permission="categories.manage"><CategoriesPage /></Guard>} />
          <Route path="configuracoes" element={<SettingsPage />} />
          <Route path="perfil" element={<ProfilePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
