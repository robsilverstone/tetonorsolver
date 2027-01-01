import type { TaskRequest, TaskResponse, Tasks } from "./puzzleWorker.ts";
import PuzzleWorker from "./puzzleWorker.ts?worker&inline";

/** Solving can take a while on a slow phone, so it happens in the background to keep the page responsive. */
let worker = new PuzzleWorker();

let lastTaskId = 0;

/** Runs a task in the background, after any that were started before it. */
export function runInBackground<TaskName extends keyof Tasks>(
  taskName: TaskName,
  ...parameters: Parameters<Tasks[TaskName]>
): Promise<ReturnType<Tasks[TaskName]>> {
  lastTaskId++;
  const taskId = lastTaskId;
  const taskWorker = worker;
  return new Promise((resolve, reject) => {
    function handleMessage({ data }: MessageEvent<TaskResponse>) {
      if (data.taskId === taskId) {
        stopListening();
        resolve(data.result as ReturnType<Tasks[TaskName]>);
      }
    }
    function handleError() {
      stopListening();
      reject(new Error("Something went wrong. Please try again."));
    }
    function stopListening() {
      taskWorker.removeEventListener("message", handleMessage);
      taskWorker.removeEventListener("error", handleError);
    }
    taskWorker.addEventListener("message", handleMessage);
    taskWorker.addEventListener("error", handleError);
    const request: TaskRequest = { taskId, taskName, parameters };
    taskWorker.postMessage(request);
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
