let count = 0;

/** ขอบกระจกหักเหแสง ทำงานเฉพาะ Chromium เบราว์เซอร์อื่นได้กระจกฝ้าจาก CSS */
export function attachLens(el: HTMLElement): () => void {
  if (!("userAgentData" in navigator) || !CSS.supports("backdrop-filter", "url(#a)")) return () => {};
  const NS = "http://www.w3.org/2000/svg";
  const id = "lens-" + count++;
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.style.position = "absolute";
  svg.setAttribute("aria-hidden", "true");
  const filter = document.createElementNS(NS, "filter");
  filter.id = id;
  svg.append(filter);
  document.body.append(svg);

  const draw = () => {
    const w = el.offsetWidth, h = el.offsetHeight;
    if (!w || !h) return;
    const step = 4, W = Math.ceil(w / step), H = Math.ceil(h / step), radius = 26, band = 30;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const image = ctx.createImageData(W, H);
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const px = (i + 0.5) * step - w / 2, py = (j + 0.5) * step - h / 2;
        const ax = Math.abs(px) - (w / 2 - radius), ay = Math.abs(py) - (h / 2 - radius);
        const ox = Math.max(ax, 0), oy = Math.max(ay, 0), l = Math.hypot(ox, oy);
        const depth = radius - (l + Math.min(Math.max(ax, ay), 0));
        const m = Math.max(0, 1 - depth / band) ** 2;
        const nx = l > 0 ? ox / l : ax > ay ? 1 : 0, ny = l > 0 ? oy / l : ax > ay ? 0 : 1;
        image.data.set([128 - Math.sign(px) * nx * m * 127, 128 - Math.sign(py) * ny * m * 127, 128, 255], (j * W + i) * 4);
      }
    ctx.putImageData(image, 0, 0);
    const set = (node: Element, attrs: Record<string, string | number>) => Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, String(v)));
    set(filter, { filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB", x: 0, y: 0, width: w, height: h });
    const map = document.createElementNS(NS, "feImage");
    set(map, { href: canvas.toDataURL(), x: 0, y: 0, width: w, height: h, preserveAspectRatio: "none", result: "m" });
    const move = document.createElementNS(NS, "feDisplacementMap");
    set(move, { in: "SourceGraphic", in2: "m", scale: 90, xChannelSelector: "R", yChannelSelector: "G" });
    filter.replaceChildren(map, move);
    el.style.backdropFilter = `url(#${id}) blur(7px) saturate(1.6)`;
  };
  const observer = new ResizeObserver(draw);
  observer.observe(el);
  return () => {
    observer.disconnect();
    svg.remove();
  };
}
