export function chartGeometry(checkpoints) {
  const top = 12;
  const bottom = 110;
  const left = 10;
  const right = 590;
  const maximum = checkpoints.reduce((max, checkpoint) => {
    return checkpoint.pledged > max ? checkpoint.pledged : max;
  }, 0n);
  const points = checkpoints.map(({ credited, label }, index) => {
    const x = checkpoints.length > 1 ? left + (right - left) * index / (checkpoints.length - 1) : left;
    const ratio = maximum === 0n ? 0 : Number(credited * 10_000n / maximum) / 10_000;
    const y = bottom - ratio * (bottom - top);
    return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)), label };
  });
  const line = points.map(({ x, y }, index) => `${index ? "L" : "M"} ${x} ${y}`).join(" ");
  const fill = points.length > 1 ? `${line} L ${points.at(-1).x} ${bottom} L ${left} ${bottom} Z` : "";
  return { line, fill, points, maximum };
}
