"use client";

import * as React from "react";
import { IconInfoCircle } from "@tabler/icons-react";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/**
 * Info icon that reveals a long explanation without taking up page space.
 *
 * Opens on hover for mouse and on tap for touch (Radix tooltips ignore taps,
 * so this is a popover with hover wiring). Keyboard users get it via
 * focus/Enter. Renders nothing when there is no text.
 */
export function ScoreExplanation({
  text,
  label = "Why this score?",
  className,
}: {
  text?: string | null;
  label?: string;
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);

  if (!text) return null;

  // Hover only for real mice; touch taps go through the normal click toggle.
  const onEnter = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse") setOpen(true);
  };
  const onLeave = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse") setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label}
          onPointerEnter={onEnter}
          onPointerLeave={onLeave}
          className={cn(
            "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden",
            className,
          )}
        >
          <IconInfoCircle className="size-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        className="max-h-64 w-72 max-w-[calc(100vw-2rem)] overflow-y-auto"
        onPointerEnter={onEnter}
        onPointerLeave={onLeave}
        // Don't steal focus on hover-open.
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <p className="leading-relaxed">{text}</p>
      </PopoverContent>
    </Popover>
  );
}
