import { AdminDashboard } from './components/AdminDashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginPortal } from './components/LoginPortal';
import { ParentPortal } from './components/ParentPortal';
import { TeacherWorkspace } from './components/TeacherWorkspace';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { SchoolStoreProvider, useSchoolStore } from './context/SchoolStoreContext';

function PortalRouter() {
  const { authReady, currentUser } = useSchoolStore();
  const { t } = useLanguage();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-blue-800 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-500">{t('app.loading')}</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <LoginPortal />;
  }

  if (currentUser.role === 'admin') {
    return <AdminDashboard />;
  }
  if (currentUser.role === 'teacher') {
    return <TeacherWorkspace />;
  }
  return <ParentPortal />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <SchoolStoreProvider>
          <PortalRouter />
        </SchoolStoreProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
