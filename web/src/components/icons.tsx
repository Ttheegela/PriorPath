import type { ReactNode } from "react";

/** 16px line icons. Decorative: always paired with a text label. */
const PATHS: Record<string, ReactNode> = {
  overview: <path d="M2.5 13.5v-4m3.67 4v-8m3.66 8v-6m3.67 6v-11" />,
  cases: <path d="M3 4h10M3 8h10M3 12h10" />,
  log: <><circle cx="8" cy="8" r="5.5" /><path d="M8 5v3l2 1.5" /></>,
  workspace: <><circle cx="8" cy="8" r="2" /><path d="M8 1.5v2m0 9v2m6.5-6.5h-2m-9 0h-2m11.1-4.6-1.4 1.4m-6.4 6.4-1.4 1.4m9.2 0-1.4-1.4M4.8 4.8 3.4 3.4" /></>,
  upload: <path d="M8 10.5v-8m0 0L5 5.5m3-3 3 3M2.5 10.5v2a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-2" />,
  check: <path d="m3 8.5 3.2 3L13 4.5" />,
  arrow: <path d="M3 8h10m0 0L9 4m4 4-4 4" />,
  back: <path d="M13 8H3m0 0 4-4M3 8l4 4" />,
  shield: <path d="M8 1.8 2.8 3.7v4c0 3 2.1 5.3 5.2 6.5 3.1-1.200 5.2-3.500 5.2-6.500v-4L8 1.800Z" />,
  download: <path d="M8 2.5v8m0 0 3-3m-3 3-3-3M2.5 10.500v2a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-2" />,
  exit: <path d="M6 2.5H3.500a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1H6m4.500-3 3-2.500m0 0-3-2.500m3 2.500H6" />,
  sparkle: <path d="M8 2v3m0 6v3M2 8h3m6 0h3M4 4l1.500 1.500m5 5L12 12m0-8-1.500 1.500m-5 5L4 12" />,
  file: <path d="M9 1.500H4.500a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V5L9 1.500Zm0 0V5h3.500" />,
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "size-4" }: { name: IconName; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
      {PATHS[name]}
    </svg>
  );
}
