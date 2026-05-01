import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { Calendar, Home, Users, Plus, UserCheck, LogOut, Stethoscope } from 'lucide-react';
import { useMsal } from '@azure/msal-react';
import { apiFetch } from '../auth/apiFetch';

const AUTH_ENABLED = import.meta.env.VITE_AUTH_ENABLED === 'true';

type NavItem = {
  name: string;
  href: string;
  icon: React.ElementType;
  children?: { name: string; href: string }[];
};

const NAV: NavItem[] = [
  { name: 'Dashboard',       href: '/',               icon: Home        },
  { name: 'Schedule',        href: '/schedule',        icon: Calendar,
    children: [
      { name: 'Weekly',  href: '/schedule' },
      { name: 'Monthly', href: '/schedule/monthly' },
    ]
  },
  { name: 'Available Staff', href: '/available-staff', icon: UserCheck   },
  { name: 'New Visit',       href: '/new-visit',       icon: Plus        },
  { name: 'Patients',        href: '/patients',        icon: Users       },
  { name: 'Clinicians',      href: '/clinicians',      icon: Stethoscope },
];

function LogoutButton() {
  const { instance } = useMsal();
  return (
    <button
      onClick={() => instance.logoutRedirect()}
      className="flex items-center gap-2 w-full px-3 py-2 text-sm text-gray-500 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
    >
      <LogOut className="w-4 h-4" />
      Sign out
    </button>
  );
}

export function Root() {
  const location = useLocation();
  const [unassignedCount, setUnassignedCount] = useState<number | null>(null);

  useEffect(() => {
    function fetchCount() {
      apiFetch('/api/stats').then(r => r.json()).then(d => setUnassignedCount(d.unassigned ?? null)).catch(() => {});
    }
    fetchCount();
    const id = setInterval(fetchCount, 60_000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="w-56 bg-white border-r border-gray-200 flex flex-col shrink-0">
        <div className="px-5 py-5 border-b border-gray-100">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest">VNS Suffolk</p>
          <p className="text-sm font-bold text-gray-800 mt-0.5">Scheduling</p>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {NAV.map(({ name, href, icon: Icon, children }) => {
            const isScheduleSection = children && location.pathname.startsWith('/schedule');
            return (
              <div key={href}>
                <NavLink
                  to={href}
                  end={!children && href === '/'}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
                      isActive || isScheduleSection
                        ? 'bg-blue-50 text-blue-700 font-medium'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="flex-1">{name}</span>
                  {name === 'Dashboard' && unassignedCount != null && unassignedCount > 0 && (
                    <span className="ml-auto text-xs font-semibold bg-red-500 text-white rounded-full px-1.5 py-0.5 leading-none">
                      {unassignedCount}
                    </span>
                  )}
                </NavLink>
                {children && isScheduleSection && (
                  <div className="ml-4 mt-0.5 space-y-0.5">
                    {children.map(child => (
                      <NavLink
                        key={child.href}
                        to={child.href}
                        end
                        className={({ isActive }) =>
                          `block px-3 py-1.5 rounded-lg text-xs transition-colors ${
                            isActive
                              ? 'bg-blue-100 text-blue-700 font-medium'
                              : 'text-gray-500 hover:text-gray-800 hover:bg-gray-100'
                          }`
                        }
                      >
                        {child.name}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {AUTH_ENABLED && (
          <div className="px-3 py-4 border-t border-gray-100">
            <LogoutButton />
          </div>
        )}
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
}
