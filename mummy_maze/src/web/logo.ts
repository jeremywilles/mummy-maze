/** Letters are cut from straight strokes on a 10-unit-high grid, like chiselled stone. */
const LETTERS: Record<string, { width: number; d: string }> = {
  M: { width: 11, d: 'M0 10V0L5.5 6.5L11 0V10' },
  U: { width: 8, d: 'M0 0V10H8V0' },
  Y: { width: 9, d: 'M0 0L4.5 5L9 0M4.5 4.6V10' },
  A: { width: 10, d: 'M0 10L5 0L10 10M2 7H8' },
  Z: { width: 8, d: 'M0 0H8L0 10H8' },
  E: { width: 7, d: 'M7 0H0V10H7M0 5H5.6' },
};

export function logo(): string {
  let x = 3;
  let d = '';
  for (const char of 'MUMMY MAZE') {
    const letter = LETTERS[char];
    if (letter) {
      d += `<path transform="translate(${x} 3)" d="${letter.d}"/>`;
      x += letter.width + 4;
    } else {
      x += 4;
    }
  }
  const layer = (color: string, width: number, dy: number) =>
    `<g fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="miter" stroke-linecap="square" transform="translate(0 ${dy})">${d}</g>`;
  return `<svg class="logo" viewBox="0 0 ${x} 19" role="img" aria-label="Mummy Maze">
    <defs><linearGradient id="carved" gradientUnits="userSpaceOnUse" x1="0" y1="1" x2="0" y2="12">
      <stop offset="0" stop-color="#ffe9a6"/><stop offset=".5" stop-color="#f5bd35"/><stop offset="1" stop-color="#c7771c"/>
    </linearGradient></defs>
    ${layer('#33190f', 4.2, 1.6)}${layer('#33190f', 4.2, 0)}${layer('#8f4d17', 2.6, 1.1)}${layer('url(#carved)', 2.6, 0)}
  </svg>`;
}
