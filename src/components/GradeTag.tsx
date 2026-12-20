import { GRADE_META, type GradeLevel } from '../domain/types';

interface GradeTagProps {
  level: GradeLevel;
  className?: string;
}

/** 等级标签：始终带文字，不靠颜色单独传达；不及格是唯一实心朱砂填充。 */
export function GradeTag({ level, className }: GradeTagProps) {
  return (
    <span className={`grade-tag grade-tag--${level}${className ? ` ${className}` : ''}`}>
      {GRADE_META[level].label}
    </span>
  );
}
