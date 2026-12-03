import { useEffect, useMemo, useRef, useState } from 'react';

const visualElements = new Set(
  'article aside b blockquote br caption circle clipPath code col colgroup dd defs desc div dl dt ellipse em figcaption figure footer g h1 h2 h3 h4 h5 h6 header hr i img li line linearGradient main marker ol p path polygon polyline pre radialGradient rect s section small span stop strong style sub sup svg table tbody td text textPath th thead title tr tspan u ul'.toLowerCase().split(' '),
);
const visualAttributes = new Set(
  'aria-label aria-hidden class id role style alt width height colspan rowspan viewBox preserveAspectRatio x y x1 x2 y1 y2 cx cy r rx ry d points fill fill-opacity fill-rule stroke stroke-width stroke-opacity stroke-linecap stroke-linejoin stroke-dasharray opacity transform text-anchor dominant-baseline font-family font-size font-weight offset stop-color stop-opacity gradientUnits gradientTransform clip-path marker-start marker-end markerWidth markerHeight refX refY orient'.toLowerCase().split(' '),
);

function sanitizeVisual(html: string) {
  if (typeof document === 'undefined') return '';
  const template = document.createElement('template');
  template.innerHTML = html;
  for (const node of template.content.querySelectorAll('*')) {
    const tag = node.localName.toLowerCase();
    if (!visualElements.has(tag)) {
      node.remove();
      continue;
    }
    for (const attr of node.getAttributeNames()) {
      if (visualAttributes.has(attr.toLowerCase())) continue;
      if (tag === 'img' && attr === 'src' && /^data:image\/(png|jpeg|gif|webp);base64,/i.test(node.getAttribute(attr) ?? '')) continue;
      node.removeAttribute(attr);
    }
  }
  return template.innerHTML;
}

/**
 * A small HTML visual written by the AI (diagram, comparison, mini chart), shown in an isolated frame: no same-origin access
 * (no cookies, no app data), no network (Content-Security-Policy allows only inline styles, inline SVG and data: images), and
 * its own script only reports the height so the frame fits the content.
 */
export function HtmlVisual({ html }: { html: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(120);
  const id = useMemo(() => Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join(''), []);
  const doc = useMemo(() => `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; script-src 'nonce-${id}'; base-uri 'none'; form-action 'none'">
<style>html,body{margin:0;padding:8px;font:14px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1d2433;background:transparent;overflow:hidden}
@media (prefers-color-scheme: dark){html,body{color:#e6e9ef}}*{box-sizing:border-box;max-width:100%}</style></head><body>${sanitizeVisual(html)}
<script nonce="${id}">(function(){var s=function(){parent.postMessage({prqVisual:${JSON.stringify(id)},h:document.documentElement.scrollHeight},'*')};
addEventListener('load',s);new ResizeObserver(s).observe(document.body);s();})();</script></body></html>`, [html, id]);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source !== ref.current?.contentWindow || e.data?.prqVisual !== id) return;
      const h = Number(e.data.h);
      if (Number.isFinite(h)) setHeight(Math.min(Math.max(h, 40), 900));
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, [id]);
  return (
    <iframe ref={ref} title="visual" sandbox="allow-scripts" srcDoc={doc} data-testid="html-visual"
      style={{ width: '100%', height, border: '1px solid rgba(127,127,127,.25)', borderRadius: 8, display: 'block', background: 'transparent' }} />
  );
}
