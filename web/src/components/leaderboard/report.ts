import { amount, isSample, numberText, projection, type Row, type Axis } from "./boardData";
import type { TranslateFn } from "@/i18n";

export type Context = CanvasRenderingContext2D;
export const colors = ["#097967", "#bc6c0b", "#5063c6", "#aa447d"];

export function label(
  ctx: Context,
  text: string,
  x: number,
  y: number,
  width: number,
  size = 14,
  color = "#505760",
  weight = 500,
  align: CanvasTextAlign = "left",
) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px -apple-system,BlinkMacSystemFont,"PingFang SC",Arial,sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y, width);
}

export function report(title: string, subtitle: string, t: TranslateFn, paint: (ctx: Context) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = 2160;
  canvas.height = 1360;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(2, 2);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, 1080, 680);
  ctx.fillStyle = "#181b20";
  ctx.fillRect(0, 0, 1080, 115);
  label(ctx, "OpenProbe", 42, 40, 180, 23, "#fff", 650);
  label(ctx, title, 220, 40, 590, 23, "#fff", 600);
  if (isSample()) label(ctx, t("guide.sample"), 1036, 40, 195, 18, "#ffe2a7", 600, "right");
  label(ctx, subtitle, 42, 82, 985, 16, "#c7ced8");
  ctx.save();
  paint(ctx);
  ctx.restore();
  ctx.fillStyle = "#e2e6ec";
  ctx.fillRect(42, 616, 996, 1);
  label(ctx, (isSample() ? t("guide.sample") + "   /   " : "") + t("guide.source"), 42, 645, 900, 15);
  label(ctx, "OpenProbe", 1036, 645, 110, 15, "#151922", 600, "right");
  const a = document.createElement("a");
  a.href = canvas.toDataURL("image/png");
  a.download = "OpenProbe-" + (isSample() ? "sample-" : "") + title + ".png";
  a.click();
}

export function savePlot(
  rows: Row[],
  axis: Axis,
  domain: string,
  scope: string,
  unit: string,
  t: TranslateFn,
) {
  const { dots, line } = projection(rows, axis);
  if (!dots.length) return;
  const maximum = dots[dots.length - 1].x;
  const bottom = Math.floor(Math.min(95, ...dots.map((d) => d.value)) / 5) * 5;
  const top = Math.max(100, ...dots.map((d) => d.value));
  const x = (n: number) => 95 + (900 * n) / maximum;
  const y = (n: number) => 520 - ((n - bottom) * 332) / (top - bottom);
  report(t("board.chart") + "  /  " + domain, scope + "   ·   " + unit, t, (ctx) => {
    label(ctx, "↑ " + domain, 55, 150, 470, 16, "#262b32", 600);
    label(
      ctx,
      t("guide.plotCount", { n: dots.length, all: rows.length }),
      995,
      150,
      330,
      15,
      "#505760",
      500,
      "right",
    );
    label(ctx, "●   " + t("board.boundary"), 765, 150, 255, 15, "#0a7363", 600, "right");
    for (let i = 0; i <= 4; i++) {
      const v = bottom + ((top - bottom) * i) / 4,
        h = (maximum * i) / 4;
      ctx.strokeStyle = "#dfe5e8";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(x(h), 188);
      ctx.lineTo(x(h), 520);
      ctx.moveTo(95, y(v));
      ctx.lineTo(995, y(v));
      ctx.stroke();
      label(ctx, String(+v.toFixed(2)), 80, y(v), 63, 14, "#5c6570", 500, "right");
      label(
        ctx,
        i === 0 ? "0" : axis === "costPerTask" ? amount(h) : numberText(h, 0),
        x(h),
        544,
        130,
        14,
        "#5c6570",
        500,
        "center",
      );
    }
    ctx.strokeStyle = "#197e6a";
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    line.forEach((p, i) => {
      if (i) ctx.lineTo(x(p.x), y(line[i - 1].value));
      ctx.lineTo(x(p.x), y(p.value));
    });
    ctx.stroke();
    const occupied: { x: number; y: number }[] = [];
    for (const d of [...line, ...dots.filter((d) => !line.includes(d))]) {
      const px = x(d.x),
        py = y(d.value);
      ctx.fillStyle = line.includes(d) ? "#027964" : "#8a94a4";
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
      const lx = px > 830 ? px - 10 : px + 10;
      const start = px > 830 ? lx - 136 : lx;
      const ly = [py - 14, py + 15, py - 35, py + 36].find(
        (k) =>
          k >= 178 &&
          k < 524 &&
          !dots.some(
            (other) =>
              x(other.x) > start - 6 && x(other.x) < start + 142 && Math.abs(y(other.value) - k) < 12,
          ) &&
          !occupied.some((p) => Math.abs(start - p.x) < 144 && Math.abs(k - p.y) < 18),
      );
      if (ly != null) {
        ctx.font = "550 13px -apple-system,Arial,sans-serif";
        const width = Math.min(136, ctx.measureText(d.p.name).width);
        ctx.fillStyle = "#ffffffed";
        ctx.fillRect((px > 830 ? lx - width : lx) - 2, ly - 8, width + 4, 16);
        label(ctx, d.p.name, lx, ly, 136, 13, "#222832", 550, px > 830 ? "right" : "left");
        occupied.push({ x: start, y: ly });
      }
    }
    label(ctx, unit + " →", 546, 587, 740, 17, "#353b42", 600, "center");
  });
}
