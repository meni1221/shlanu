/**
 * Runs tasks one at a time per key, in arrival order, while different keys
 * proceed in parallel. A queued task waits for the previous one on its key
 * even when that one failed.
 */
export class KeyedLock {
  private readonly locks = new Map<string, Promise<void>>();

  async run<T>(key: string, task: () => Promise<T>): Promise<T> {
    const previous = this.locks.get(key) ?? Promise.resolve();
    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });
    const queued = previous.then(() => current);
    this.locks.set(key, queued);

    await previous;
    try {
      return await task();
    } finally {
      release();
      if (this.locks.get(key) === queued) {
        this.locks.delete(key);
      }
    }
  }
}
