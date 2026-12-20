import { useMemo } from 'react';
import { EmptyState } from '../components/EmptyState';
import { GradeAside, GradeMarginFooter } from '../components/GradeAside';
import { GradeCards } from '../components/GradeCards';
import { GradeTable } from '../components/GradeTable';
import { GradesEmptyArt, SearchEmptyArt } from '../components/Illustrations';
import { OverviewBand } from '../components/OverviewBand';
import { Toolbar } from '../components/Toolbar';
import { IconArrowRight, IconPlus } from '../components/icons';
import {
  ALL_LEVELS,
  effectiveClassFilter,
  filterAndSortRecords,
  getClassOptions,
  hasActiveFilters,
} from '../domain/query';
import { computeOverview } from '../domain/stats';
import type { GradeLevel, GradeRecord, SortOption } from '../domain/types';

interface GradesPageProps {
  records: readonly GradeRecord[];
  query: string;
  classFilter: string;
  levelFilter: GradeLevel | typeof ALL_LEVELS;
  sort: SortOption;
  highlightId: string | null;
  onQueryChange: (value: string) => void;
  onClassChange: (value: string) => void;
  onLevelChange: (value: GradeLevel | typeof ALL_LEVELS) => void;
  onSortChange: (value: SortOption) => void;
  onClearFilters: () => void;
  onOpenCreate: () => void;
  onEdit: (recordId: string) => void;
  onDelete: (recordId: string) => void;
}

/** 成绩管理页：页题、四项概览、搜索/筛选/排序、成绩表/卡片与页边笺。 */
export function GradesPage({
  records,
  query,
  classFilter,
  levelFilter,
  sort,
  highlightId,
  onQueryChange,
  onClassChange,
  onLevelChange,
  onSortChange,
  onClearFilters,
  onOpenCreate,
  onEdit,
  onDelete,
}: GradesPageProps) {
  const stats = useMemo(() => computeOverview(records), [records]);
  const classOptions = useMemo(() => getClassOptions(records), [records]);
  const effectiveClass = effectiveClassFilter(classFilter, classOptions);

  const filtered = useMemo(
    () =>
      filterAndSortRecords(records, {
        query,
        className: effectiveClass,
        level: levelFilter,
        sort,
      }),
    [records, query, effectiveClass, levelFilter, sort],
  );

  const isEmpty = records.length === 0;
  const filtersActive = hasActiveFilters({
    query,
    className: effectiveClass,
    level: levelFilter,
  });

  const resultText =
    filtersActive && filtered.length > 0
      ? `共 ${records.length} 条 · 当前显示 ${filtered.length} 条`
      : `共 ${records.length} 条`;

  return (
    <div className="page page--grades">
      <header className={`page-head${isEmpty ? ' page-head--empty' : ''}`}>
        <div className="page-head-copy">
          <h1 id="grades-title" className="page-title" data-page-title tabIndex={-1}>
            成绩管理
          </h1>
          <p className="page-desc">录入、修订并查看每一次成绩记录。</p>
        </div>

        <button
          id="grades-add-button"
          type="button"
          className="btn btn-primary btn-add"
          onClick={onOpenCreate}
        >
          <IconPlus width={18} height={18} />
          <span>录入成绩</span>
        </button>
      </header>

      <OverviewBand stats={stats} />

      <div className="grades-layout">
        <div className="grades-main">
          <section className="records-section" aria-labelledby="records-title">
            <h2 id="records-title" className="sr-only">
              成绩记录
            </h2>

            {isEmpty ? (
              <EmptyState
                art={<GradesEmptyArt className="empty-illustration" />}
                title="还没有成绩记录"
                body="空白的成绩簿，正等着写下第一笔进步。"
                action={
                  <button type="button" className="text-action" onClick={onOpenCreate}>
                    录入第一条成绩
                    <IconArrowRight width={17} height={17} />
                  </button>
                }
              />
            ) : (
              <>
                <Toolbar
                  query={query}
                  className={effectiveClass}
                  level={levelFilter}
                  sort={sort}
                  classOptions={classOptions}
                  hasActiveFilters={filtersActive}
                  onQueryChange={onQueryChange}
                  onClassChange={onClassChange}
                  onLevelChange={onLevelChange}
                  onSortChange={onSortChange}
                  onClearAll={onClearFilters}
                />

                {filtered.length === 0 ? (
                  <EmptyState
                    tone="compact"
                    art={<SearchEmptyArt className="empty-illustration empty-illustration--compact" />}
                    title="没有找到相符的记录"
                    body="换一个关键词，或清空筛选再试试。"
                    action={
                      <button type="button" className="btn btn-secondary" onClick={onClearFilters}>
                        清空搜索与筛选
                      </button>
                    }
                  />
                ) : (
                  <>
                    <GradeTable
                      records={filtered}
                      highlightId={highlightId}
                      onEdit={onEdit}
                      onDelete={onDelete}
                    />
                    <GradeCards
                      records={filtered}
                      highlightId={highlightId}
                      onEdit={onEdit}
                      onDelete={onDelete}
                    />
                    <div className="results-foot">
                      <p className="results-count" data-testid="results-count">
                        {resultText}
                      </p>
                      <p className="results-note">概览与图表始终按全部记录统计</p>
                    </div>
                  </>
                )}
              </>
            )}
          </section>

          <GradeMarginFooter />
        </div>

        <GradeAside />
      </div>
    </div>
  );
}
