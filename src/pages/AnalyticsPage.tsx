import { useMemo } from 'react';
import { ClassAverageChart } from '../components/charts/ClassAverageChart';
import { GradeDistributionChart } from '../components/charts/GradeDistributionChart';
import { ScoreBandsChart } from '../components/charts/ScoreBandsChart';
import { EmptyState } from '../components/EmptyState';
import { AnalyticsEmptyArt } from '../components/Illustrations';
import { IconInfo } from '../components/icons';
import { getClassOptions } from '../domain/query';
import { computeOverview } from '../domain/stats';
import type { GradeRecord } from '../domain/types';

interface AnalyticsPageProps {
  records: readonly GradeRecord[];
  onGoCreate: () => void;
}

/** 统计分析页：三张定制图表均由全部记录实时聚合，不受成绩管理页筛选影响。 */
export function AnalyticsPage({ records, onGoCreate }: AnalyticsPageProps) {
  const overview = useMemo(() => computeOverview(records), [records]);
  const classCount = useMemo(() => getClassOptions(records).length, [records]);
  const isEmpty = records.length === 0;

  return (
    <div className="page page--analytics">
      <header className="page-head page-head--analytics">
        <div className="page-head-copy">
          <h1 id="analytics-title" className="page-title" data-page-title tabIndex={-1}>
            统计分析
          </h1>
          <p className="page-desc">从分布与对比中，看见班级此刻的位置。</p>
        </div>

      </header>

      {isEmpty ? (
        <EmptyState
          art={<AnalyticsEmptyArt className="empty-illustration" />}
          title="还没有可以分析的数据"
          body="先录入几条成绩，这里就会长出第一张图表。"
          action={
            <button type="button" className="btn btn-primary" onClick={onGoCreate}>
              去录入成绩
            </button>
          }
        />
      ) : (
        <>
          <p className="scope-bar" data-testid="analytics-scope">
            <span className="scope-chip-icon" aria-hidden="true">
              <IconInfo width={14} height={14} />
            </span>
            <span className="scope-bar-label">统计范围：</span>
            <span className="scope-bar-value">
              全部 <strong>{overview.count}</strong> 条成绩 · <strong>{classCount}</strong> 个班级
            </span>
          </p>

          <div className="analytics-grid">
            <GradeDistributionChart records={records} />
            <ClassAverageChart records={records} />
            <ScoreBandsChart records={records} />
          </div>

          <footer className="analytics-footer">
            <p className="analytics-quote">分数是此刻的刻度，不是学生的全部。</p>
            <p className="analytics-method">
              统计口径：总评 = 平时成绩 × 30% + 期末成绩 × 70%，四舍五入保留一位小数。等级、分数段、平均分与概览均基于同一份舍入后总评，按全部记录计算。
            </p>
          </footer>
        </>
      )}
    </div>
  );
}
