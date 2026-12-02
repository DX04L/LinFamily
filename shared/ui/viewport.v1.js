/* CLC Viewport v1 — read-only geometry, CSS pixels in the caller's layout viewport.
 * Phase 1: top-level and one same-origin, untransformed iframe (e.g. DX sites).
 * No auth, DOM writes, messaging, or keyboard policy changes.
 */
(function (root) {
  'use strict';
  function local(w) {
    const v = w.visualViewport;
    const height = w.document.documentElement.clientHeight || w.innerHeight;
    const top = v && Number.isFinite(v.offsetTop) ? v.offsetTop : 0;
    const bottom = v && v.height > 0 ? top + v.height : height;
    return {top, bottom, height: Math.max(0, bottom - top), source: 'local'};
  }
  function project(parent, frame, height) {
    const origin = frame.top + frame.borderTop;
    const top = Math.min(height, Math.max(0, parent.top - origin));
    const bottom = Math.max(top, Math.min(height, parent.bottom - origin));
    return {top, bottom, height: bottom - top, source: 'parent'};
  }
  function read(w = root) {
    const own = local(w);
    if (w === w.parent) return own;
    try {
      const p = w.parent;
      // Only one same-origin hop in v1. Never bypass cross-origin isolation.
      if (p !== p.parent || p.location.origin !== w.location.origin) return {...own, source:'unsupported-frame'};
      const f = w.frameElement;
      if (!f || f.ownerDocument !== p.document) return {...own, source:'unsupported-frame'};
      const r = f.getBoundingClientRect();
      const h = w.document.documentElement.clientHeight || w.innerHeight;
      // CSS transforms/scaling and unusual frame geometry require a later adapter.
      if (Math.abs(r.height - f.offsetHeight) > 1 || Math.abs(r.width - f.offsetWidth) > 1 ||
          Math.abs(f.clientHeight - h) > 2) return {...own, source:'unsupported-frame'};
      return project(local(p), {top:r.top,borderTop:f.clientTop}, h);
    } catch (_) { return {...own, source:'unsupported-frame'}; }
  }
  function subscribe(callback, w = root) {
    const targets = [w, w.visualViewport];
    try {
      if (w !== w.parent && w.parent === w.parent.parent &&
          w.parent.location.origin === w.location.origin) targets.push(w.parent,w.parent.visualViewport);
    } catch (_) {}
    const pairs = [];
    for (const t of new Set(targets)) if (t) for (const event of ['resize','scroll']) {
      t.addEventListener(event,callback,{passive:true}); pairs.push([t,event]);
    }
    return () => pairs.forEach(([t,event])=>t.removeEventListener(event,callback));
  }
  root.CLCViewport = Object.freeze({version:1, read, subscribe, project});
})(window);
