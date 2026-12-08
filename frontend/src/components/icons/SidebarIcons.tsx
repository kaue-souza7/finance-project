import type { ReactNode, SVGProps } from "react";

/**
 * Conjunto de ícones monolineares desenhado no estilo do SF Symbols:
 * grade de 24, traço 1,75, cantos e extremidades arredondados.
 * Usado na navegação lateral para manter a linguagem visual da Apple.
 */
interface SidebarIconProps extends Omit<SVGProps<SVGSVGElement>, "children"> {
  size?: number;
}

const BASE_STROKE_WIDTH = 1.75;

interface IconBaseProps extends SidebarIconProps {
  /** Ajuste óptico para igualar a área visual entre símbolos de formatos diferentes. */
  opticalScale?: number;
  children: ReactNode;
}

function IconBase({
  size = 20,
  opticalScale = 1,
  strokeWidth = BASE_STROKE_WIDTH,
  children,
  ...props
}: IconBaseProps) {
  const stroke = Number(strokeWidth) || BASE_STROKE_WIDTH;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <g
        transform={
          opticalScale === 1
            ? undefined
            : `translate(12 12) scale(${opticalScale}) translate(-12 -12)`
        }
        strokeWidth={stroke / opticalScale}
      >
        {children}
      </g>
    </svg>
  );
}

export function HouseIcon(props: SidebarIconProps) {
  return (
    <IconBase opticalScale={1.08} {...props}>
      <path d="M4.75 10.25 12 4.25l7.25 6v8.05c0 .72-.58 1.3-1.3 1.3H6.05c-.72 0-1.3-.58-1.3-1.3v-8.05Z" />
      <path d="M9.9 19.6v-4.05c0-.58.47-1.05 1.05-1.05h2.1c.58 0 1.05.47 1.05 1.05v4.05" />
    </IconBase>
  );
}

export function CalendarCheckIcon(props: SidebarIconProps) {
  return (
    <IconBase opticalScale={1.08} {...props}>
      <rect x="4.75" y="5.75" width="14.5" height="14" rx="3.25" />
      <path d="M8.25 3.75v3.5M15.75 3.75v3.5M4.75 9.75h14.5" />
      <path d="m9 14.75 2 2 4-4.25" />
    </IconBase>
  );
}

export function ChartLineUpIcon(props: SidebarIconProps) {
  return (
    <IconBase opticalScale={1.1} {...props}>
      <path d="M4.75 4.5v13.75c0 .69.56 1.25 1.25 1.25h13.25" />
      <path d="m7.5 14.5 3-3.15 2.55 2.25 4.7-4.85" />
      <path d="M14.75 8.75h3v3" />
    </IconBase>
  );
}

export function ArrowsLeftRightIcon(props: SidebarIconProps) {
  return (
    <IconBase opticalScale={1.12} {...props}>
      <path d="M4.75 9.25h14.5" />
      <path d="m16.5 6.5 3 2.75-3 2.75" />
      <path d="M19.25 14.75h-14.5" />
      <path d="m7.5 12-3 2.75 3 2.75" />
    </IconBase>
  );
}

export function TagIcon(props: SidebarIconProps) {
  return (
    <IconBase opticalScale={0.86} {...props}>
      <path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" />
      <circle cx="7.5" cy="7.5" r="1.15" />
    </IconBase>
  );
}

export function SquareGridIcon(props: SidebarIconProps) {
  return (
    <IconBase opticalScale={1.1} {...props}>
      <rect x="4.6" y="4.6" width="6.4" height="6.4" rx="1.9" />
      <rect x="13" y="4.6" width="6.4" height="6.4" rx="1.9" />
      <rect x="4.6" y="13" width="6.4" height="6.4" rx="1.9" />
      <rect x="13" y="13" width="6.4" height="6.4" rx="1.9" />
    </IconBase>
  );
}

export function TargetIcon(props: SidebarIconProps) {
  return (
    <IconBase opticalScale={1.05} {...props}>
      <circle cx="12" cy="12" r="7.75" />
      <circle cx="12" cy="12" r="3.9" />
      <circle cx="12" cy="12" r=".8" fill="currentColor" stroke="none" />
    </IconBase>
  );
}

export function BuildingIcon(props: SidebarIconProps) {
  return (
    <IconBase {...props}>
      <path d="M4.75 19.75v-8.5c0-.41.34-.75.75-.75h4c.41 0 .75.34.75.75v8.5" />
      <path d="M10.25 19.75V5.25c0-.55.45-1 1-1h6c.55 0 1 .45 1 1v14.5" />
      <path d="M3.5 19.75h17" />
      <path d="M13.25 8.25h1.75M16.5 8.25h.01M13.25 12h1.75M16.5 12h.01M13.25 15.75h1.75M16.5 15.75h.01M7 14.25h.01M7 17h.01" />
    </IconBase>
  );
}

export function GearIcon(props: SidebarIconProps) {
  return (
    <IconBase opticalScale={0.94} {...props}>
      <path d="M10.28 3.17A9 9 0 0 1 13.72 3.17L13.49 6.03A6.15 6.15 0 0 1 15.17 6.73L17.03 4.54A9 9 0 0 1 19.46 6.97L17.27 8.83A6.15 6.15 0 0 1 17.97 10.51L20.83 10.28A9 9 0 0 1 20.83 13.72L17.97 13.49A6.15 6.15 0 0 1 17.27 15.17L19.46 17.03A9 9 0 0 1 17.03 19.46L15.17 17.27A6.15 6.15 0 0 1 13.49 17.97L13.72 20.83A9 9 0 0 1 10.28 20.83L10.51 17.97A6.15 6.15 0 0 1 8.83 17.27L6.97 19.46A9 9 0 0 1 4.54 17.03L6.73 15.17A6.15 6.15 0 0 1 6.03 13.49L3.17 13.72A9 9 0 0 1 3.17 10.28L6.03 10.51A6.15 6.15 0 0 1 6.73 8.83L4.54 6.97A9 9 0 0 1 6.97 4.54L8.83 6.73A6.15 6.15 0 0 1 10.51 6.03L10.28 3.17Z" />
      <circle cx="12" cy="12" r="2.9" />
    </IconBase>
  );
}

export function XMarkIcon(props: SidebarIconProps) {
  return (
    <IconBase opticalScale={1.1} {...props}>
      <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />
    </IconBase>
  );
}

export function ComposeIcon(props: SidebarIconProps) {
  return (
    <IconBase opticalScale={1.05} {...props}>
      <path d="M13.25 4.75H7.1c-1.3 0-2.35 1.05-2.35 2.35v9.8c0 1.3 1.05 2.35 2.35 2.35h9.8c1.3 0 2.35-1.05 2.35-2.35v-6.15" />
      <path d="m13.1 14.05.45-3.05 6.1-6.1a1.45 1.45 0 0 1 2.05 2.05l-6.1 6.1-2.5.55Z" />
    </IconBase>
  );
}

export function BubbleIcon(props: SidebarIconProps) {
  return (
    <IconBase opticalScale={1.1} {...props}>
      <path d="M12 4.5c-4.42 0-8 3.13-8 7 0 2.12 1.08 4.02 2.78 5.28l-.48 2.72 3.04-1.45c.85.23 1.75.35 2.66.35 4.42 0 8-3.13 8-7s-3.58-7-8-7Z" />
    </IconBase>
  );
}
