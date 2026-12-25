import React, { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { AuthContext } from '../App';
import { DEMO_ROLES, isDemoMode, getDemoRoleId, switchDemoRole, exitDemoMode } from '../demo/demoState';

export default function DemoBanner() {
  const { setUser } = useContext(AuthContext);
  const navigate = useNavigate();

  if (!isDemoMode()) return null;

  const activeRoleId = getDemoRoleId();

  const handleSwitch = (role) => {
    if (role.id === activeRoleId) return;
    const nextUser = switchDemoRole(role.id);
    setUser(nextUser);
    navigate(role.route, { replace: true });
  };

  const handleExit = () => {
    exitDemoMode();
    setUser(null);
    navigate('/', { replace: true });
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-[9999] flex justify-center px-3 sm:bottom-5">
      <div className="pointer-events-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-white/[0.12] bg-[#101117]/88 px-3.5 py-2.5 text-xs shadow-[0_16px_48px_rgba(0,0,0,0.6),0_0_0_1px_rgba(245,158,11,0.12)] backdrop-blur-xl sm:flex-nowrap sm:gap-4 sm:px-4">
        <div className="flex min-w-0 items-center">
          <div className="flex min-w-0 flex-col sm:flex-row sm:items-center sm:gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-amber-300">Demo Mode</span>
            <span className="truncate text-[11px] text-white/55">Sample data · Changes are temporary</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-xl border border-white/[0.08] bg-black/45 p-0.5">
            {DEMO_ROLES.map((role) => {
              const active = role.id === activeRoleId;
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => handleSwitch(role)}
                  className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-[11px] font-bold tracking-wide transition ${
                    active
                      ? 'bg-amber-400 text-black shadow-sm'
                      : 'text-white/60 hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  {role.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleExit}
            title="Exit Demo Mode"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-[11px] font-semibold text-white/75 transition hover:border-rose-400/40 hover:bg-rose-500/15 hover:text-rose-200"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Exit</span>
          </button>
        </div>
      </div>
    </div>
  );
}
