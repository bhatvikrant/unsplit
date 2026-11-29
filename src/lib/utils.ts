import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// The theme's own font sizes (index.css, --text-*), so a merge knows `text-footnote` is a size, not a colour.
const twMerge = extendTailwindMerge({ extend: { theme: { text: ["headline", "subhead", "footnote", "detail", "label", "caption"] } } });

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
