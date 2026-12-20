import { useMemo } from 'react';
import { computeScoreBands } from '../../domain/stats';
import type { GradeRecord } from '../../domain/types';

interface ChartProps {
  records: readonly GradeRecord[];
}

interface AxisConfig {
  yMax: number;
  ticks: number[];
}

function niceAxis(maxCount: number): AxisConfig {
  if (maxCount <= 0) return { yMax: 1, ticks: [0, 1] };
  const rough = Math.max(1, maxCount / 4);
  const power = 10 ** Math.floor(Math.log10(rough));
  const normalized = rough / power;
  const nice = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  const step = Math.max(1, Math.round(nice * power));
  const yMax = Math.max(step, Math.ceil(maxCount / step) * step);
  const ticks: number[] = [];
  for (let value = 0; value <= yMax; value += step) ticks.push(value);
  return { yMax, ticks };
}

/** 图 03 · 分数段分布：五根纵向柱，纵轴从 0 开始，柱顶直接标注人数（含 0）。 */
export function ScoreBandsChart({ records }: ChartProps) {
  const bands = useMemo(() => computeScoreBands(records), [records]);
  const axis = useMemo(() => niceAxis(bands.maxCount), [bands.maxCount]);

  return (
    <figure className="chart-card chart-card--bands" aria-labelledby="chart-bands-title">
      <figcaption className="chart-head">
        <span className="chart-index">图 03</span>
        <h2 id="chart-bands-title" className="chart-title">
          分数段分布
        </h2>
        <p className="chart-desc">
          按舍入后的总评分为五段，每段人数直接标在柱顶；“60 以下”与不及格人数一致。
        </p>
      </figcaption>

      <div className="chart-visual bands-visual" aria-hidden="true">
        <div className="bands-chart">
          <div className="bands-axis-title">人数（人）</div>

          <div className="bands-yaxis">
            {axis.ticks.map((tick) => (
              <span
                key={tick}
                className="bands-ytick"
                style={{ bottom: `${(tick / axis.yMax) * 100}%` }}
              >
                {tick}
              </span>
            ))}
          </div>

          <div className="bands-plot">
            <div className="bands-major-grid">
              {axis.ticks.map((tick) => (
                <span
                  key={tick}
                  className={`bands-hline${tick === 0 ? ' is-base' : ''}`}
                  style={{ bottom: `${(tick / axis.yMax) * 100}%` }}
                />
              ))}
            </div>

            <div className="bands-columns">
              {bands.bands.map((band, index) => {
                const heightPct = axis.yMax > 0 ? (band.count / axis.yMax) * 100 : 0;
                return (
                  <div key={band.key} className={`band-col band-col--${band.key}`}>
                    <span
                      className="band-count"
                      style={{ bottom: `calc(${heightPct}% + 7px)` }}
                    >
                      {band.count}
                    </span>
                    <div
                      className="band-bar"
                      style={{
                        height: `${heightPct}%`,
                        animationDelay: `${index * 45}ms`,
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bands-xlabels">
            {bands.bands.map((band) => (
              <span key={band.key} className="band-xlabel">
                {band.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="sr-only">
        <table>
          <caption>分数段分布数据：共 {bands.total} 条成绩</caption>
          <thead>
            <tr>
              <th scope="col">分数段</th>
              <th scope="col">人数</th>
            </tr>
          </thead>
          <tbody>
            {bands.bands.map((band) => (
              <tr key={band.key}>
                <th scope="row">{band.label}</th>
                <td>{band.count} 人</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
