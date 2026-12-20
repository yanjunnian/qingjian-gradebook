import type { AppRoute } from '../hooks/useHashRoute';
import { BrandMark } from './BrandMark';

interface HeaderProps {
  route: AppRoute;
}

export function Header({ route }: HeaderProps) {
  return (
    <header className="site-header">
      <div className="header-inner">
        <a className="brand" href="#/grades">
          <BrandMark className="brand-mark" />
          <span className="brand-copy">
            <span className="brand-name">青笺成绩簿</span>
            <span className="brand-tagline">教与学，皆有迹可循</span>
          </span>
        </a>

        <nav className="site-nav" aria-label="主导航">
          <a
            className={`nav-tab${route === 'grades' ? ' is-active' : ''}`}
            href="#/grades"
            aria-current={route === 'grades' ? 'page' : undefined}
          >
            成绩管理
          </a>
          <a
            className={`nav-tab${route === 'analytics' ? ' is-active' : ''}`}
            href="#/analytics"
            aria-current={route === 'analytics' ? 'page' : undefined}
          >
            统计分析
          </a>
        </nav>
      </div>
    </header>
  );
}
