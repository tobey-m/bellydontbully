/* Shared semantic colors for DOM and map paint. Keep exported card artwork independent. */
export const palette = {
  "canvas": "#F2F2EE",
  "surface": "#FAFAF8",
  "brand": "#FF913D",
  "text": "#292925",
  "muted": "#70706A",
  "safe": "#52B788",
  "caution": "#F4CB43",
  "danger": "#E65353"
} as const;
export const bellyColors = { safe: palette.safe, caution: palette.caution, danger: palette.danger } as const;
