import { useMemo } from 'react';
import { computeGradeDistribution } from '../../domain/stats';
import type { GradeRecord } from '../../domain/types';

interface ChartProps {
  records: readonly GradeRecord[];
}

/** 图 01 · 等级分布：横向“等级谱带”+ 四行直接读数图例，零人数等级也保留。 */
export function GradeDistributionChart({ records }: ChartProps) {
  const distribution = useMemo(() => computeGradeDistribution(records), [records]);
  const visibleSegments = distribution.items.filter((item) => item.count > 0);

  return (
    <figure className="chart-card chart-card--distribution" aria-labelledby="chart-grade-title">
      <figcaption className="chart-head">
        <span className="chart-index">图 01</span>
        <h2 id="chart-grade-title" className="chart-title">
          等级分布
        </h2>
        <p className="chart-desc">按四舍五入后的总评判定，看四个等级的人数与占比。</p>
      </figcaption>

      <div className="chart-visual grade-visual" aria-hidden="true">
        <div className="grade-spectrum">
          <div className="spectrum-bar">
            {visibleSegments.map((item) => (
              <span
                key={item.level}
                className={`spectrum-seg spectrum-seg--${item.level}`}
                style={{ width: `${item.percentage}%` }}
              />
            ))}
          </div>
          <div className="spectrum-scale">
            <span>0%</span>
            <span>占比</span>
            <span>100%</span>
          </div>
        </div>

        <ul className="grade-legend">
          {distribution.items.map((item) => (
            <li
              key={item.level}
              className={`legend-row legend-row--${item.level}${item.count === 0 ? ' is-zero' : ''}`}
            >
              <span className="legend-swatch" />
              <span className="legend-name">{item.label}</span>
              <span className="legend-value">
                <strong>{item.count}</strong> 人 <span aria-hidden="true">·</span>{' '}
                {item.percentText}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="sr-only">
        <table>
          <caption>等级分布数据：共 {distribution.total} 条成绩</caption>
          <thead>
            <tr>
              <th scope="col">等级</th>
              <th scope="col">人数</th>
              <th scope="col">占比</th>
            </tr>
          </thead>
          <tbody>
            {distribution.items.map((item) => (
              <tr key={item.level}>
                <th scope="row">{item.label}</th>
                <td>{item.count} 人</td>
                <td>{item.percentText}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
