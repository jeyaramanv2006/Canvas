import React, { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, LogOut } from 'lucide-react';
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
    <div className="sticky top-0 z-[9999] flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/30 bg-[#14120b]/95 px-3 py-2 text-xs text-amber-100 backdrop-blur-md sm:px-5">
      <div className="flex items-center gap-2 min-w-0">
        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-amber-400/20 text-amber-300">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <span className="font-bold uppercase tracking-wider text-amber-300">Demo Mode</span>
        <span className="hidden text-amber-100/70 md:inline">— Sample data only. Changes are temporary and never saved.</span>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2">
        <div className="flex items-center rounded-lg border border-white/10 bg-black/40 p-0.5">
          {DEMO_ROLES.map((role) => {
            const active = role.id === activeRoleId;
            return (
              <button
                key={role.id}
                type="button"
                onClick={() => handleSwitch(role)}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                  active
                    ? 'bg-amber-400 text-black shadow-sm'
                    : 'text-white/70 hover:bg-white/10 hover:text-white'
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
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-400/30 bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-200 transition hover:bg-rose-500/25"
        >
          <LogOut className="h-3 w-3" aria-hidden="true" />
          <span>Exit Demo</span>
        </button>
      </div>
    </div>
  );
}
