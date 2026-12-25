import React, { Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import LoginTopographicBackground from './components/LoginTopographicBackground';
import { getHomeRoute } from './lib/rbac';
import { getToken, setToken } from './api/client';
import { mockApi } from './mockApi';
import { isDemoMode, getDemoUser, exitDemoMode } from './demo/demoState';

const CanvasserDashboard = React.lazy(() => import('./pages/CanvasserDashboard'));
const ManagerDashboard = React.lazy(() => import('./pages/ManagerDashboard'));
const CEODashboard = React.lazy(() => import('./pages/CEODashboard'));
const CFODashboard = React.lazy(() => import('./pages/CFODashboard'));
const CCODashboard = React.lazy(() => import('./pages/CCODashboard'));
const CSODashboard = React.lazy(() => import('./pages/CSODashboard'));
const ForcePasswordResetModal = React.lazy(() => import('./components/ForcePasswordResetModal'));
const TopographicBackground = React.lazy(() => import('./components/TopographicBackground'));
const DemoBanner = React.lazy(() => import('./components/DemoBanner'));

const RouteLoader = () => (
  <div className="min-h-screen bg-[#0d0e12] flex items-center justify-center">
    <div className="w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
  </div>
);

export const AuthContext = React.createContext(null);

function App() {
  const [user, setUserState] = React.useState(() => {
    try {
      if (isDemoMode()) return getDemoUser();
      const cached = localStorage.getItem('mg_current_user');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [initializing, setInitializing] = React.useState(true);
  const [navDimmed, setNavDimmed] = React.useState(false);

  const setUser = React.useCallback((newUser) => {
    if (isDemoMode()) {
      if (!newUser) {
        exitDemoMode();
      }
      setUserState(newUser);
      return;
    }
    if (newUser) {
      localStorage.setItem('mg_current_user', JSON.stringify(newUser));
      setUserState(newUser);
    } else {
      localStorage.removeItem('mg_current_user');
      setToken('');
      setUserState(null);
    }
  }, []);

  React.useEffect(() => {
    async function restoreSession() {
      if (isDemoMode()) {
        setUserState(getDemoUser());
        setInitializing(false);
        return;
      }
      const token = getToken();
      if (token) {
        try {
          const currentUser = await mockApi.getCurrentUser();
          if (currentUser) {
            setUser(currentUser);
          } else {
            setUser(null);
          }
        } catch {
          // Token expired or invalid
          setUser(null);
        }
      } else {
        setUser(null);
      }
      setInitializing(false);
    }
    restoreSession();
  }, [setUser]);

  if (initializing && getToken()) {
    return (
      <div className="min-h-screen bg-[#0d0e12] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ user, setUser, setNavDimmed }}>
      <Router>
        <div className="min-h-screen bg-transparent text-white font-sans selection:bg-amber-400 selection:text-black relative isolate">
          {isDemoMode() && (
            <Suspense fallback={null}>
              <DemoBanner />
            </Suspense>
          )}
          {!user ? (
            <LoginTopographicBackground />
          ) : (
            <Suspense fallback={null}>
              <TopographicBackground dimmed={navDimmed} />
            </Suspense>
          )}
          {user && (
            <Suspense fallback={null}>
              <ForcePasswordResetModal />
            </Suspense>
          )}
          <Suspense fallback={<RouteLoader />}>
            <Routes>
            {/* Root — redirect based on role */}
            <Route
              path="/"
              element={
                !user ? (
                  <Login />
                ) : (
                  <Navigate to={getHomeRoute(user)} replace />
                )
              }
            />

            {/* Canvasser Dashboard */}
            <Route
              path="/canvasser"
              element={user ? <CanvasserDashboard /> : <Navigate to="/" replace />}
            />

            {/* Admin Operations Executive */}
            <Route
              path="/manager"
              element={user ? <ManagerDashboard /> : <Navigate to="/" replace />}
            />

            {/* Chief Executive Officer (CEO) */}
            <Route
              path="/ceo"
              element={user ? <CEODashboard /> : <Navigate to="/" replace />}
            />

            {/* Chief Financial Officer (CFO) */}
            <Route
              path="/cfo"
              element={user ? <CFODashboard /> : <Navigate to="/" replace />}
            />

            {/* Chief Coordinating Officer (CCO) */}
            <Route
              path="/cco"
              element={user ? <CCODashboard /> : <Navigate to="/" replace />}
            />

            {/* Chief Strategy Officer (CSO) */}
            <Route
              path="/cso"
              element={user ? <CSODashboard /> : <Navigate to="/" replace />}
            />

            {/* Fallback Catch-all */}
            <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </div>
      </Router>
    </AuthContext.Provider>
  );
}

export default App;
