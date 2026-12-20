import { useCallback, useEffect, useState } from 'react';

export type AppRoute = 'grades' | 'analytics';

const HASH_TO_ROUTE: Record<string, AppRoute> = {
  '#/grades': 'grades',
  '#/analytics': 'analytics',
};

export function parseRouteHash(hash: string): AppRoute | null {
  return HASH_TO_ROUTE[hash] ?? null;
}

/**
 * 基于 hash 的两页路由：
 * - 默认 #/grades，统计页 #/analytics；
 * - 未知或空 hash 回退到成绩管理页，并用 replaceState 修正地址，不污染后退历史；
 * - 刷新保持当前页，浏览器前进/后退由 hashchange 驱动。
 */
export function useHashRoute(): {
  route: AppRoute;
  navigate: (next: AppRoute) => void;
} {
  const [route, setRoute] = useState<AppRoute>(() => {
    if (typeof window === 'undefined') return 'grades';
    return parseRouteHash(window.location.hash) ?? 'grades';
  });

  useEffect(() => {
    const syncFromLocation = () => {
      const parsed = parseRouteHash(window.location.hash);
      if (parsed) {
        setRoute(parsed);
        return;
      }
      const base = `${window.location.pathname}${window.location.search}`;
      window.history.replaceState(null, '', `${base}#/grades`);
      setRoute('grades');
    };

    syncFromLocation();
    window.addEventListener('hashchange', syncFromLocation);
    return () => window.removeEventListener('hashchange', syncFromLocation);
  }, []);

  const navigate = useCallback((next: AppRoute) => {
    const targetHash = `#/${next}`;
    setRoute(next);
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
  }, []);

  return { route, navigate };
}
