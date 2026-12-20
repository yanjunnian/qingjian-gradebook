import type { SVGProps } from 'react';

/** 品牌图标：iOS 应用图标式的圆角方形，系统蓝底 + 白色「青」字。 */
export function BrandMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false" {...props}>
      <rect x="1.5" y="1.5" width="37" height="37" rx="9.5" fill="#007AFF" />
      <rect
        x="1.5"
        y="1.5"
        width="37"
        height="37"
        rx="9.5"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.22"
        strokeWidth="1"
      />
      <text
        x="20"
        y="27.2"
        textAnchor="middle"
        fontSize="21.5"
        fontWeight="700"
        fontFamily="-apple-system, 'SF Pro Display', 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif"
        fill="#FFFFFF"
      >
        青
      </text>
    </svg>
  );
}
