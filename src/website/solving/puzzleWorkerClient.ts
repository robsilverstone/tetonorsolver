import type { TaskRequest, Tasks } from "./puzzleWorker.ts";
import PuzzleWorker from "./puzzleWorker.ts?worker&inline";

/** Solving can take a while on a slow phone, so it happens in the background to keep the page responsive. */
let worker = new PuzzleWorker();

/** Runs one task in the background. The caller must wait for it to finish, or cancel it, before starting another. */
export function runInBackground<TaskName extends keyof Tasks>(
  taskName: TaskName,
  ...parameters: Parameters<Tasks[TaskName]>
): Promise<ReturnType<Tasks[TaskName]>> {
  return new Promise((resolve, reject) => {
    worker.onmessage = ({ data }) => resolve(data);
    worker.onerror = () =>
      reject(new Error("Something went wrong. Please try again."));
    worker.postMessage({ taskName, parameters } satisfies TaskRequest);
  });
}

/** Stops the task that is running. Nothing that is waiting for its result will ever continue. */
export function cancelBackgroundTask(): void {
  // A worker cannot be interrupted, so a new one has to take its place.
  worker.terminate();
  worker = new PuzzleWorker();
}

/** Runs one task in the background, but cancels it and returns null if it takes too long. */
export async function runWithTimeLimit<TaskName extends keyof Tasks>(
  milliseconds: number,
  taskName: TaskName,
  ...parameters: Parameters<Tasks[TaskName]>
): Promise<ReturnType<Tasks[TaskName]> | null> {
  let timer: number | undefined;
  const cancelledTask = new Promise<null>((resolve) => {
    timer = window.setTimeout(() => {
      cancelBackgroundTask();
      resolve(null);
    }, milliseconds);
  });
  try {
    return await Promise.race([
      runInBackground(taskName, ...parameters),
      cancelledTask,
    ]);
  } finally {
    window.clearTimeout(timer);
  }
}
