/* Runs reference detection off the main thread. Message: { id, buffer, w, h, cam } -> { id, found }. */
'use strict';
importScripts('geometry.js?v=3', 'pose.js?v=3', 'refine.js?v=3', 'detect.js?v=3');
self.onmessage = e => {
  const { id, buffer, w, h, cam } = e.data;
  let found = [];
  try { found = self.PMDetect.find(new Uint8ClampedArray(buffer), w, h, cam); } catch (err) { console.error(err); }
  self.postMessage({ id, found });
};
