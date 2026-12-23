"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";

const VIEWPORT_MARGIN = 16;
const DROPDOWN_OFFSET = 9;
const MAX_DROPDOWN_HEIGHT = 300;
const MOBILE_BREAKPOINT = 640;

type Placement = "top" | "bottom";

type LayoutState = {
  ready: boolean;
  isMobile: boolean;
  placement: Placement;
  style: CSSProperties;
};

export interface AdaptiveDropdownProps {
  open: boolean;
  anchorRef: RefObject<HTMLElement | null>;
  ignoreRef?: RefObject<HTMLElement | null>;
  onClose: () => void;
  ariaLabel?: string;
  role?: string;
  className?: string;
  minWidth?: number;
  children: ReactNode;
}

export function AdaptiveDropdown({
  open,
  anchorRef,
  ignoreRef,
  onClose,
  ariaLabel,
  role,
  className = "",
  minWidth = 0,
  children,
}: AdaptiveDropdownProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const [layout, setLayout] = useState<LayoutState>({
    ready: false,
    isMobile: false,
    placement: "bottom",
    style: {},
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  const updatePosition = useCallback(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isMobile = vw <= MOBILE_BREAKPOINT;

    if (isMobile) {
      setLayout({
        ready: true,
        isMobile: true,
        placement: "bottom",
        style: {},
      });
      return;
    }

    const rect = anchor.getBoundingClientRect();
    const spaceBelow = Math.max(0, vh - rect.bottom - DROPDOWN_OFFSET - VIEWPORT_MARGIN);
    const spaceAbove = Math.max(0, rect.top - DROPDOWN_OFFSET - VIEWPORT_MARGIN);

    const measuredHeight = panelRef.current?.scrollHeight ?? MAX_DROPDOWN_HEIGHT;
    const desiredHeight = Math.min(MAX_DROPDOWN_HEIGHT, Math.max(measuredHeight, 120));

    const placement: Placement =
      spaceBelow < desiredHeight && spaceAbove > spaceBelow ? "top" : "bottom";

    const availableSpace = placement === "bottom" ? spaceBelow : spaceAbove;
    const maxHeight = Math.max(110, Math.min(MAX_DROPDOWN_HEIGHT, Math.floor(availableSpace)));

    const maxAllowedWidth = Math.max(160, vw - VIEWPORT_MARGIN * 2);
    const width = Math.min(maxAllowedWidth, Math.max(Math.round(rect.width), minWidth));

    const unclampedLeft = rect.left;
    const left = Math.max(
      VIEWPORT_MARGIN,
      Math.min(unclampedLeft, vw - VIEWPORT_MARGIN - width),
    );

    const style: CSSProperties = {
      position: "fixed",
      left: `${Math.round(left)}px`,
      width: `${Math.round(width)}px`,
      maxHeight: `${maxHeight}px`,
      ...(placement === "bottom"
        ? { top: `${Math.round(rect.bottom + DROPDOWN_OFFSET)}px` }
        : { bottom: `${Math.round(vh - rect.top + DROPDOWN_OFFSET)}px` }),
    };

    setLayout({
      ready: true,
      isMobile: false,
      placement,
      style,
    });
  }, [anchorRef, minWidth]);

  useLayoutEffect(() => {
    if (!open || !mounted) return;
    updatePosition();
  }, [open, mounted, updatePosition, children]);

  useEffect(() => {
    if (!open || !mounted) return;

    let rafId = 0;
    const scheduleUpdate = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        updatePosition();
      });
    };

    window.addEventListener("scroll", scheduleUpdate, { passive: true, capture: true });
    window.addEventListener("resize", scheduleUpdate);

    const panel = panelRef.current;
    const observer =
      panel && typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(scheduleUpdate)
        : null;
    if (panel && observer) observer.observe(panel);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleUpdate, true);
      window.removeEventListener("resize", scheduleUpdate);
      observer?.disconnect();
    };
  }, [open, mounted, updatePosition]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (panelRef.current?.contains(target)) return;
      if (anchorRef.current?.contains(target)) return;
      if (ignoreRef?.current?.contains(target)) return;
      onClose();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, anchorRef, ignoreRef, onClose]);

  if (!open || !mounted) return null;

  return createPortal(
    <div className="ga-dropdown-portal">
      {layout.isMobile && (
        <div
          className="ga-sheet-backdrop"
          aria-hidden="true"
          onClick={onClose}
        />
      )}
      <div
        ref={panelRef}
        role={role}
        aria-label={ariaLabel}
        data-placement={layout.placement}
        data-mobile={layout.isMobile ? "true" : "false"}
        className={`ga-adaptive-popover ${layout.isMobile ? "is-sheet" : `is-${layout.placement}`} ${className}`.trim()}
        style={{
          ...layout.style,
          visibility: layout.ready ? "visible" : "hidden",
        }}
      >
        {layout.isMobile && <div className="ga-sheet-handle" aria-hidden="true" />}
        {children}
      </div>
    </div>,
    document.body,
  );
}
