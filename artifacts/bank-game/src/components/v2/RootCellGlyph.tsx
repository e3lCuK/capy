/**
 * Mini energy mark for each Economy v3 root segment cell.
 * Same Zap language as the flask timer (outline, not the old root fork).
 */

import { Zap } from "lucide-react";

type Props = {
  kind: string;
  segment?: number;
  size?: number;
};

export default function RootCellGlyph({ kind, segment, size = 9 }: Props) {
  return (
    <span
      className="v3-root-glyph"
      data-v3-root-glyph={kind}
      data-v3-energy-glyph="true"
      data-v3-root-glyph-segment={
        segment == null ? undefined : String(segment)
      }
      aria-hidden="true"
    >
      <Zap
        className="v3-root-glyph-svg"
        size={size}
        strokeWidth={2.25}
        fill="none"
        aria-hidden="true"
      />
    </span>
  );
}
