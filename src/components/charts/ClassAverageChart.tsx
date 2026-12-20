import { Fragment, useMemo } from 'react';
import { computeClassAverages } from '../../domain/stats';
import type { GradeRecord } from '../../domain/types';

interface ChartProps {
  records: readonly GradeRecord[];
}

const TICKS = [0, 20, 40, 60, 80, 100] as const;

/** 图 02 · 各班平均分对比：从 0 到 100 的横向条形图 + 全体平均分参考线。 */
export function ClassAverageChart({ records }: ChartProps) {
  const data = useMemo(() => computeClassAverages(records), [records]);
  const rows = data.classes;
  const overallPct =
    data.overallAverageTenths === null
      ? 0
      : Math.max(0, Math.min(100, data.overallAverageTenths / 10));
  const labelOnLeft = overallPct > 62;

  return (
    <figure className="chart-card chart-card--class" aria-labelledby="chart-class-title">
      <figcaption className="chart-head">
        <span className="chart-index">图 02</span>
        <h2 id="chart-class-title" className="chart-title">
          各班平均分对比
        </h2>
        <p className="chart-desc">
          按班级汇总总评平均分，从高到低排列；横轴从 0 到 100，不截断刻度。
        </p>
      </figcaption>

      {data.classCount === 1 && (
        <p className="chart-hint">再添加一个班级后即可横向对比。</p>
      )}

      <div className="chart-visual class-visual" aria-hidden="true">
        <div className="cc-grid">
          {rows.map((row, index) => {
            const rowNumber = index + 1;
            const pct = Math.max(0, Math.min(100, row.averageTenths / 10));
            return (
              <Fragment key={row.className}>
                <div className="cc-name" style={{ gridColumn: 1, gridRow: rowNumber }}>
                  {row.className}
                </div>
                <div className="cc-track" style={{ gridColumn: 2, gridRow: rowNumber }}>
                  <div className="cc-track-inner">
                    <div
                      className="cc-bar"
                      style={{
                        width: `${pct}%`,
                        animationDelay: `${index * 55}ms`,
                      }}
                    />
                    <span
                      className="cc-value"
                      style={{
                        left: `calc(${pct}% + 8px)`,
                        animationDelay: `${index * 55 + 110}ms`,
                      }}
                    >
                      {row.averageText}
                    </span>
                  </div>
                </div>
              </Fragment>
            );
          })}

          <div
            className="cc-gridlines"
            style={{ gridColumn: 2, gridRow: `1 / span ${rows.length}` }}
          >
            {TICKS.map((tick) => (
              <span key={tick} className="cc-vline" style={{ left: `${tick}%` }} />
            ))}
          </div>

          <div
            className="cc-refline"
            style={{ gridColumn: 2, gridRow: `1 / span ${rows.length}` }}
          >
            <div className="cc-ref" style={{ left: `${overallPct}%` }}>
              <span className={`cc-ref-label${labelOnLeft ? ' cc-ref-label--left' : ''}`}>
                全体平均 {data.overallAverageText}
              </span>
            </div>
          </div>

          <div className="cc-axis" style={{ gridColumn: 2, gridRow: rows.length + 1 }}>
            {TICKS.map((tick) => (
              <span
                key={tick}
                className="cc-tick"
                style={
                  tick === 0
                    ? { left: 0, transform: 'none' }
                    : tick === 100
                      ? { left: 'auto', right: 0, transform: 'none' }
                      : { left: `${tick}%` }
                }
              >
                {tick}
              </span>
            ))}
          </div>
        </div>

        <p className="chart-key">
          <span className="key-line key-line--bar" />
          实心条：各班平均分
          <span className="key-gap" />
          <span className="key-line key-line--dash" />
          虚线：全体平均分（{data.overallAverageText} 分）
        </p>
      </div>

      <div className="sr-only">
        <table>
          <caption>
            各班平均分对比数据：共 {data.classCount} 个班级、{rows.reduce((sum, row) => sum + row.count, 0)} 条成绩，
            全体平均分 {data.overallAverageText} 分
          </caption>
          <thead>
            <tr>
              <th scope="col">班级</th>
              <th scope="col">人数</th>
              <th scope="col">总评平均分</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.className}>
                <th scope="row">{row.className}</th>
                <td>{row.count} 人</td>
                <td>{row.averageText} 分</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
