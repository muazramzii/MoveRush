/** A simple person in the middle of the picture. Only the pose model sees it, while it warms up. */
export function drawPractiseFigure(canvas: OffscreenCanvas): void {
  const pen = canvas.getContext('2d')!;
  const { width, height } = canvas;
  const line = (color: string, size: number, ...points: [number, number][]) => {
    pen.strokeStyle = color;
    pen.lineWidth = size * height;
    pen.beginPath();
    points.forEach(([x, y]) => pen.lineTo(width / 2 + x * height, y * height));
    pen.stroke();
  };
  pen.fillStyle = '#d8d2c4';
  pen.fillRect(0, 0, width, height);
  pen.lineCap = pen.lineJoin = 'round';
  for (const side of [-1, 1]) {
    line('#27405f', 0.075, [side * 0.045, 0.5], [side * 0.05, 0.7], [side * 0.05, 0.88]);
    line('#f2f2f2', 0.05, [side * 0.05, 0.91], [side * 0.075, 0.92]);
    line('#b98362', 0.045, [side * 0.1, 0.27], [side * 0.14, 0.4], [side * 0.13, 0.52]);
  }
  line('#c8452f', 0.13, [-0.035, 0.29], [0.035, 0.29], [0.02, 0.47], [-0.02, 0.47], [-0.035, 0.29]);
  line('#b98362', 0.05, [0, 0.2], [0, 0.25]);
  pen.fillStyle = '#b98362';
  pen.beginPath();
  pen.ellipse(width / 2, 0.14 * height, 0.045 * height, 0.06 * height, 0, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = '#2b1d14';
  pen.beginPath();
  pen.ellipse(width / 2, 0.105 * height, 0.05 * height, 0.035 * height, 0, 0, Math.PI * 2);
  pen.fill();
  for (const side of [-1, 1]) pen.fillRect(width / 2 + side * 0.017 * height - 2, 0.135 * height, 4, 3);
}
