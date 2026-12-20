import {
  GRADE_LEVELS,
  GRADE_META,
  SORT_OPTIONS,
  type GradeLevel,
  type SortOption,
} from '../domain/types';
import { ALL_CLASSES, ALL_LEVELS } from '../domain/query';
import { IconChevronDown, IconClose, IconSearch } from './icons';

interface ToolbarProps {
  query: string;
  className: string;
  level: GradeLevel | typeof ALL_LEVELS;
  sort: SortOption;
  classOptions: readonly string[];
  hasActiveFilters: boolean;
  onQueryChange: (value: string) => void;
  onClassChange: (value: string) => void;
  onLevelChange: (value: GradeLevel | typeof ALL_LEVELS) => void;
  onSortChange: (value: SortOption) => void;
  onClearAll: () => void;
}

/** 搜索、班级筛选、等级筛选、排序与一键清除。 */
export function Toolbar({
  query,
  className,
  level,
  sort,
  classOptions,
  hasActiveFilters,
  onQueryChange,
  onClassChange,
  onLevelChange,
  onSortChange,
  onClearAll,
}: ToolbarProps) {
  return (
    <section className="toolbar" aria-label="搜索、筛选与排序">
      <div className="toolbar-search">
        <div className="toolbar-search-head">
          <label htmlFor="grade-search" className="toolbar-label">
            搜索
          </label>
          <span className="search-hint" id="grade-search-hint">
            空格分隔多关键词
          </span>
        </div>
        <div className="search-box">
          <IconSearch className="search-icon" />
          <input
            id="grade-search"
            className="search-input"
            type="text"
            inputMode="search"
            enterKeyHint="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="搜索学号、姓名或班级…"
            aria-describedby="grade-search-hint"
            autoComplete="off"
            spellCheck={false}
          />
          {query.length > 0 && (
            <button
              type="button"
              className="search-clear"
              aria-label="清空搜索"
              onClick={() => onQueryChange('')}
            >
              <IconClose width={15} height={15} />
            </button>
          )}
        </div>
      </div>

      <div className="toolbar-field">
        <label htmlFor="filter-class" className="toolbar-label">
          班级
        </label>
        <div className="select-wrap">
          <select
            id="filter-class"
            className="select-input"
            value={className}
            onChange={(event) => onClassChange(event.target.value)}
          >
            <option value={ALL_CLASSES}>全部班级</option>
            {classOptions.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <IconChevronDown className="select-chevron" width={16} height={16} />
        </div>
      </div>

      <div className="toolbar-field">
        <label htmlFor="filter-level" className="toolbar-label">
          等级
        </label>
        <div className="select-wrap">
          <select
            id="filter-level"
            className="select-input"
            value={level}
            onChange={(event) =>
              onLevelChange(event.target.value as GradeLevel | typeof ALL_LEVELS)
            }
          >
            <option value={ALL_LEVELS}>全部等级</option>
            {GRADE_LEVELS.map((item) => (
              <option key={item} value={item}>
                {GRADE_META[item].label}
              </option>
            ))}
          </select>
          <IconChevronDown className="select-chevron" width={16} height={16} />
        </div>
      </div>

      <div className="toolbar-field toolbar-field--sort">
        <label htmlFor="sort-order" className="toolbar-label">
          排序
        </label>
        <div className="select-wrap">
          <select
            id="sort-order"
            className="select-input"
            value={sort}
            onChange={(event) => onSortChange(event.target.value as SortOption)}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <IconChevronDown className="select-chevron" width={16} height={16} />
        </div>
      </div>

      {hasActiveFilters && (
        <button type="button" className="btn btn-quiet toolbar-clear" onClick={onClearAll}>
          清空搜索与筛选
        </button>
      )}
    </section>
  );
}
