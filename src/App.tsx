import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { PermissionProvider } from './auth/PermissionContext';
import { AppShell } from './components/AppShell';
import { UserDetailPage } from './pages/UserDetailPage';
import { UserListPage } from './pages/UserListPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route path='/admin/users' element={<UserListPage />} />
      <Route path='/admin/users/:id' element={<UserDetailPage />} />
      <Route path='*' element={<Navigate to='/admin/users' replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <PermissionProvider>
        <AppShell>
          <AppRoutes />
        </AppShell>
      </PermissionProvider>
    </BrowserRouter>
  );
}

