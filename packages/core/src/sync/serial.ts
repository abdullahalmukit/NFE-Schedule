/**
 * Runs async tasks one at a time, in the order they were queued. The phone's
 * SQLite database has one shared connection, and a second transaction started
 * while one is open fails ("cannot start a transaction within a transaction"),
 * so every transaction goes through one queue. A failed task does not stop
 * the ones after it.
 *
 * Do not queue a task from inside another task of the same queue: it would
 * wait for itself.
 */
export function createSerialQueue(): <T>(task: () => Promise<T>) => Promise<T> {
  let tail: Promise<unknown> = Promise.resolve();
  return <T>(task: () => Promise<T>) => {
    const run = tail.then(task);
    tail = run.catch(() => undefined);
    return run;
  };
}
