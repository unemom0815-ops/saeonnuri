import handler from '../../server/intake-handler.js';

export function onRequest(context) {
  return handler.fetch(context.request, context.env, {
    waitUntil: promise => context.waitUntil(promise)
  });
}
