// Draws the hexagon sectors on a map. Shared by the lobby map, the full map and the round map.
/** Fill, and the coloured band inside the border. */
const LOOKS = {
  home: ['rgba(140,200,255,.1)', 'rgba(140,200,255,.5)'],
  target: ['rgba(255,111,94,.17)', 'rgba(255,111,94,.85)'],
  enemy: ['rgba(255,111,94,.05)', 'rgba(255,111,94,.32)'],
};

/** areas: [{ area, look }], look being a key of LOOKS. `at` turns map metres into canvas pixels. */
export function drawAreas(ctx, areas, at, lineWidth) {
  const trace = ({ outline }) => {
    ctx.beginPath();
    outline.forEach(([x, z], i) => ctx[i ? 'lineTo' : 'moveTo'](...at(x, z)));
    ctx.closePath();
  };
  ctx.lineJoin = 'round';
  for (const { area, look } of areas) {
    const [fill, band] = LOOKS[look];
    ctx.save();
    trace(area);
    ctx.clip();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = band;
    ctx.lineWidth = lineWidth * 4.5;
    ctx.stroke();
    ctx.restore();
  }
  ctx.strokeStyle = 'rgba(9,13,16,.85)';
  ctx.lineWidth = lineWidth;
  for (const { area } of areas) {
    trace(area);
    ctx.stroke();
  }
}
