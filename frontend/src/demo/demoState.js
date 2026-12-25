// Isolated session & in-memory state controller for Demo Mode.
// Uses sessionStorage so demo sessions survive page refresh but reset cleanly on tab close / exit.
import { createDemoSeed } from './demoData';

const DEMO_FLAG_KEY = 'mg_demo_mode';
const DEMO_ROLE_KEY = 'mg_demo_role';

export const DEMO_ROLES = [
  {
    id: 'ceo',
    label: 'CEO',
    title: 'Chief Executive Officer',
    route: '/ceo',
    user: {
      id: 901,
      username: 'demo@ceo',
      name: 'Arjun Nair (Demo)',
      role: 'ceo',
      roleTitle: 'Chief Executive Officer',
      status: 'ACTIVE',
      requires_password_reset: false
    }
  },
  {
    id: 'admin',
    label: 'Admin',
    title: 'Admin Executive',
    route: '/manager',
    user: {
      id: 902,
      username: 'demo@admin',
      name: 'Priya Menon (Demo)',
      role: 'admin',
      roleTitle: 'Admin Executive',
      status: 'ACTIVE',
      requires_password_reset: false
    }
  },
  {
    id: 'cvs',
    label: 'Canvasser',
    title: 'Field Sales Executive',
    route: '/canvasser',
    user: {
      id: 903,
      username: 'demo@cvs',
      name: 'Karthik Raj (Demo)',
      role: 'cvs',
      roleTitle: 'Senior Field Executive',
      status: 'ACTIVE',
      requires_password_reset: false
    }
  }
];

let demoStore = null;

export function isDemoMode() {
  try {
    return sessionStorage.getItem(DEMO_FLAG_KEY) === 'true';
  } catch {
    return false;
  }
}

export function getDemoRoleId() {
  try {
    const r = sessionStorage.getItem(DEMO_ROLE_KEY);
    if (r === 'ceo' || r === 'admin' || r === 'cvs') return r;
  } catch {
    // ignore storage errors
  }
  return 'ceo';
}

export function getDemoUser(roleId) {
  const id = roleId || getDemoRoleId();
  const match = DEMO_ROLES.find(r => r.id === id) || DEMO_ROLES[0];
  return { ...match.user };
}

export function enterDemoMode(roleId = 'ceo') {
  const safeRole = DEMO_ROLES.some(r => r.id === roleId) ? roleId : 'ceo';
  sessionStorage.setItem(DEMO_FLAG_KEY, 'true');
  sessionStorage.setItem(DEMO_ROLE_KEY, safeRole);
  demoStore = createDemoSeed();
  return getDemoUser(safeRole);
}

export function switchDemoRole(roleId) {
  const safeRole = DEMO_ROLES.some(r => r.id === roleId) ? roleId : 'ceo';
  sessionStorage.setItem(DEMO_ROLE_KEY, safeRole);
  return getDemoUser(safeRole);
}

export function exitDemoMode() {
  try {
    sessionStorage.removeItem(DEMO_FLAG_KEY);
    sessionStorage.removeItem(DEMO_ROLE_KEY);
  } catch {
    // ignore storage errors
  }
  demoStore = null;
}

export function getDemoStore() {
  if (!demoStore) {
    demoStore = createDemoSeed();
  }
  return demoStore;
}

export function resetDemoStore() {
  demoStore = createDemoSeed();
  return demoStore;
}
