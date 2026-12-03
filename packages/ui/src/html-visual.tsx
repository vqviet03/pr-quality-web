import { useEffect, useMemo, useRef, useState } from 'react';

/**
 * A small HTML visual written by the AI (diagram, comparison, mini chart), shown in an isolated frame: no same-origin access
 * (no cookies, no app data), no network (Content-Security-Policy allows only inline styles, inline SVG and data: images), and
 * its own script only reports the height so the frame fits the content.
 */
export function HtmlVisual({ html }: { html: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(120);
  const id = useMemo(() => Math.random().toString(36).slice(2), []);
  const doc = useMemo(() => `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; script-src 'unsafe-inline'">
<style>html,body{margin:0;padding:8px;font:14px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1d2433;background:transparent;overflow:hidden}
@media (prefers-color-scheme: dark){html,body{color:#e6e9ef}}*{box-sizing:border-box;max-width:100%}</style></head><body>${html}
<script>(function(){var s=function(){parent.postMessage({prqVisual:${JSON.stringify(id)},h:document.documentElement.scrollHeight},'*')};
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
