import { IconAlertTriangle, IconAward, IconTrendingUp, IconUsers } from './icons';
import type { OverviewStats } from '../domain/stats';

interface OverviewBandProps {
  stats: OverviewStats;
}

/** 四项概览：一个 iOS 分组卡片，四个指标格；统计范围始终是全部记录。 */
export function OverviewBand({ stats }: OverviewBandProps) {
  return (
    <section className="overview-band" aria-labelledby="overview-title">
      <div className="overview-head">
        <h2 id="overview-title" className="overview-title">
          成绩概览
        </h2>
        <p className="overview-scope">
          <span className="scope-dot" aria-hidden="true" />
          按全部记录统计
        </p>
      </div>

      <dl className="overview-grid">
        <div className="overview-cell">
          <span className="metric-icon metric-icon--blue" aria-hidden="true">
            <IconUsers />
          </span>
          <dt>已录入人数</dt>
          <dd>
            <span className="overview-number">{stats.count}</span>
            <span className="overview-unit">人</span>
          </dd>
        </div>
        <div className="overview-cell">
          <span className="metric-icon metric-icon--green" aria-hidden="true">
            <IconTrendingUp />
          </span>
          <dt>平均分</dt>
          <dd>
            <span className="overview-number">{stats.averageText}</span>
            {stats.averageTenths !== null && <span className="overview-unit">分</span>}
          </dd>
        </div>
        <div className="overview-cell">
          <span className="metric-icon metric-icon--orange" aria-hidden="true">
            <IconAward />
          </span>
          <dt>最高分</dt>
          <dd>
            <span className="overview-number">{stats.highestText}</span>
            {stats.highestTenths !== null && <span className="overview-unit">分</span>}
          </dd>
        </div>
        <div className="overview-cell overview-cell--failing">
          <span className="metric-icon metric-icon--red" aria-hidden="true">
            <IconAlertTriangle />
          </span>
          <dt>不及格人数</dt>
          <dd>
            <span className="overview-number">{stats.failingCount}</span>
            <span className="overview-unit">人</span>
          </dd>
        </div>
      </dl>
    </section>
  );
}
