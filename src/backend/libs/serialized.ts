// Tasks sharing a key run one at a time, in the order they were queued
// (on globalThis so dev hot-reloads keep the same queues)
declare global {
  var __serializedTails: Map<string, Promise<unknown>> | undefined;
}
const tails = (globalThis.__serializedTails ??= new Map());

/** Run `task` after every earlier task with the same key has finished. */
export default function serialized<T>(
  key: string,
  task: () => Promise<T>,
): Promise<T> {
  const run = (tails.get(key) ?? Promise.resolve())
    .catch(() => undefined)
    .then(task);
  tails.set(key, run);
  const cleanup = () => {
    if (tails.get(key) === run) tails.delete(key);
  };
  run.then(cleanup, cleanup);
  return run;
}
