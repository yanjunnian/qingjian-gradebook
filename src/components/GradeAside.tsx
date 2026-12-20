import { GRADE_LEVELS, GRADE_META } from '../domain/types';

const RULER_RANGES: Record<string, string> = {
  excellent: '90–100',
  good: '80–89.9',
  pass: '60–79.9',
  fail: '60 以下',
};

function QuoteBlock() {
  return (
    <div className="margin-quote">
      <span className="quote-mark" aria-hidden="true">
        “
      </span>
      <p className="quote-text">
        <span className="quote-line">学如春起之苗，</span>
        <span className="quote-line">不见其增，日有所长。</span>
      </p>
      <p className="quote-sub">一次考试是一页，不是整本书。</p>
    </div>
  );
}

/**
 * 侧边参考卡片：学习小笺 + 判分刻度速查。
 * 装饰与速查性质，不承载唯一信息；小于 1280px 时侧栏隐藏，引文移到表格下方。
 */
export function GradeAside() {
  return (
    <aside className="margin-note" aria-label="学习小笺与判分刻度">
      <QuoteBlock />
      <div className="margin-rule" aria-hidden="true" />
      <div className="grade-ruler">
        <p className="ruler-title">
          判分刻度 <span>总评（舍入后）</span>
        </p>
        <ul className="ruler-list">
          {GRADE_LEVELS.map((level) => (
            <li key={level} className={`ruler-item ruler-item--${level}`}>
              <span className="ruler-range">{RULER_RANGES[level]}</span>
              <span className="ruler-label">{GRADE_META[level].label}</span>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

/** 窄屏下替代侧栏的页脚小笺：保留引文与学习氛围。 */
export function GradeMarginFooter() {
  return (
    <aside className="margin-footer" aria-label="页边笔记">
      <QuoteBlock />
    </aside>
  );
}
