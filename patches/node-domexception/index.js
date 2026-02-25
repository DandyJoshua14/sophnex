/* Stub: use Node.js native DOMException (Node 18+) instead of deprecated node-domexception */
if (typeof globalThis.DOMException === 'undefined') {
  try {
    const { MessageChannel } = require('worker_threads');
    const port = new MessageChannel().port1;
    const ab = new ArrayBuffer();
    port.postMessage(ab, [ab, ab]);
  } catch (err) {
    if (err.constructor.name === 'DOMException') {
      globalThis.DOMException = err.constructor;
    }
  }
}
module.exports = globalThis.DOMException;
