interface IllustrationProps {
  className?: string;
}

/**
 * iOS 风格空状态插画：翻开的成绩簿 + 绿色新增徽标。
 * 圆角几何、少量系统色（蓝 / 绿 / 橙），不含文字；装饰性插画对读屏隐藏。
 */
export function GradesEmptyArt({ className }: IllustrationProps) {
  return (
    <svg
      className={`illustration${className ? ` ${className}` : ''}`}
      viewBox="0 0 240 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <g strokeLinecap="round" strokeLinejoin="round">
        <circle cx="120" cy="82" r="62" fill="#EEF5FF" />
        <circle cx="190" cy="38" r="8" fill="#E3F7E8" />
        <circle cx="45" cy="122" r="5" fill="#FFEED6" />

        {/* 封面与书页 */}
        <path
          d="M55 69c24-10 46-10 65-1 19-9 41-9 65 1l4 52c-22-8-45-8-69 2-24-10-47-10-69-2Z"
          fill="#D6E8FF"
          stroke="#007AFF"
          strokeWidth="3.4"
        />
        <path
          d="M120 68c-16-8-36-8-51-2l-4 51c18-6 38-5 55 4Z"
          fill="#FFFFFF"
          stroke="#007AFF"
          strokeWidth="3.4"
        />
        <path
          d="M120 68c16-8 36-8 51-2l4 51c-18-6-38-5-55 4Z"
          fill="#FFFFFF"
          stroke="#007AFF"
          strokeWidth="3.4"
        />
        <path d="M120 68v53" stroke="#007AFF" strokeWidth="3.4" />

        <g stroke="#D1D1D6" strokeWidth="2.8">
          <path d="M81 78c10-2.2 20-2 30 1.2M82 88c10-2.2 20-2 30 1.2M83 98c10-2.2 20-2 30 1.2M84 108c6-1.3 12-1.3 18 0.2" />
          <path d="M129 79.2c10-3.2 20-3.4 30-1.2M130 89.2c10-3.2 20-3.4 30-1.2M131 99.2c10-3.2 20-3.4 30-1.2M132 109c6-1.9 12-2.2 18-1" />
        </g>

        {/* 橙色书签 */}
        <path d="M150 60h9v19l-4.5-3.2-4.5 3.2Z" fill="#FF9500" />

        {/* 绿色新增徽标 */}
        <circle cx="171" cy="113" r="17" fill="#34C759" stroke="#FFFFFF" strokeWidth="4" />
        <path d="M171 105v16M163 113h16" stroke="#FFFFFF" strokeWidth="3.6" />
      </g>
    </svg>
  );
}

/**
 * iOS 风格空状态插画：一张带简单柱状图的圆角小组件卡片 + 星标徽章。
 */
export function AnalyticsEmptyArt({ className }: IllustrationProps) {
  return (
    <svg
      className={`illustration${className ? ` ${className}` : ''}`}
      viewBox="0 0 240 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <g strokeLinecap="round" strokeLinejoin="round">
        <circle cx="120" cy="84" r="62" fill="#EEF5FF" />
        <circle cx="43" cy="46" r="7" fill="#FFEED6" />
        <circle cx="191" cy="120" r="6" fill="#E3F7E8" />

        {/* 卡片 */}
        <rect x="65" y="45" width="112" height="84" rx="17" fill="#1C1C1E" opacity="0.06" />
        <rect x="63" y="42" width="112" height="84" rx="17" fill="#FFFFFF" stroke="#DADAE0" strokeWidth="2" />
        <rect x="78" y="55" width="34" height="6" rx="3" fill="#8E8E93" />
        <circle cx="154" cy="58" r="2.4" fill="#C7C7CC" />
        <circle cx="161" cy="58" r="2.4" fill="#C7C7CC" />

        {/* 柱状图 */}
        <rect x="80" y="87" width="14" height="21" rx="4.5" fill="#007AFF" />
        <rect x="101" y="74" width="14" height="34" rx="4.5" fill="#34C759" />
        <rect x="122" y="81" width="14" height="27" rx="4.5" fill="#FF9500" />
        <rect x="143" y="66" width="14" height="42" rx="4.5" fill="#007AFF" />
        <path d="M77 109h84" stroke="#E5E5EA" strokeWidth="2.5" />

        {/* 星标徽章 */}
        <circle cx="168" cy="43" r="13" fill="#34C759" stroke="#FFFFFF" strokeWidth="3.5" />
        <path
          d="m168 36.4 1.8 4.4 4.7.4-3.6 3.1 1.1 4.6-4-2.3-4 2.3 1.1-4.6-3.6-3.1 4.7-.4Z"
          fill="#FFFFFF"
        />
      </g>
    </svg>
  );
}

/**
 * iOS 风格无结果插画：一张简洁的列表页 + 系统蓝放大镜。
 */
export function SearchEmptyArt({ className }: IllustrationProps) {
  return (
    <svg
      className={`illustration${className ? ` ${className}` : ''}`}
      viewBox="0 0 240 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <g strokeLinecap="round" strokeLinejoin="round">
        <circle cx="120" cy="82" r="62" fill="#EEF5FF" />
        <circle cx="196" cy="46" r="6" fill="#FFEED6" />
        <circle cx="44" cy="116" r="4.5" fill="#E3F7E8" />

        {/* 列表页 */}
        <rect x="68" y="42" width="86" height="92" rx="13" fill="#1C1C1E" opacity="0.05" />
        <rect x="66" y="38" width="86" height="92" rx="13" fill="#FFFFFF" stroke="#D5D5DB" strokeWidth="2" />
        <g stroke="#E5E5EA" strokeWidth="5">
          <path d="M80 58h56M80 72h56M80 86h34" />
        </g>

        {/* 放大镜 */}
        <circle cx="138" cy="92" r="27" fill="#F7FBFF" stroke="#007AFF" strokeWidth="6" />
        <path d="M124 83c4-5.2 10-7.4 16.5-6.4" stroke="#9CCBFF" strokeWidth="4" />
        <path d="m157.5 111.5 20 20" stroke="#007AFF" strokeWidth="9" />
      </g>
    </svg>
  );
}
