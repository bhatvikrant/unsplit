import { clsx, type ClassValue } from "clsx";
import type { KeyboardEvent } from "react";
import { extendTailwindMerge } from "tailwind-merge";

// The theme's own font sizes and shadows (index.css, --text-* and --shadow-*), so a merge knows `text-footnote` is a size and `shadow-btn` a shadow, not colours.
const twMerge = extendTailwindMerge({ extend: { theme: { text: ["headline", "subhead", "footnote", "detail", "label", "caption"], shadow: ["card", "pop", "btn", "hero", "ring"] } } });

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Enter pressed to act, not the Enter that accepts an IME candidate (Chrome marks that one isComposing; Safari sends it as keyCode 229). */
export function isPlainEnter(e: KeyboardEvent): boolean {
  return e.key === "Enter" && !e.nativeEvent.isComposing && e.keyCode !== 229;
}
