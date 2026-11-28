import { BrowserRouter, HashRouter } from 'react-router-dom';
import { AuthProvider } from '@/contexts/AuthContext';
import { CategoriesProvider } from '@/contexts/CategoriesContext';
import { PreferencesProvider } from '@/contexts/PreferencesContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { AppRoutes } from '@/routes/AppRoutes';

// A demo publicada roda em um único arquivo HTML, por isso usa rotas com "#".
const Router = import.meta.env.MODE === 'demo' ? HashRouter : BrowserRouter;

export default function App() {
  return (
    <Router>
      <PreferencesProvider>
        <ToastProvider>
          <AuthProvider>
            <CategoriesProvider>
              <AppRoutes />
            </CategoriesProvider>
          </AuthProvider>
        </ToastProvider>
      </PreferencesProvider>
    </Router>
  );
}
