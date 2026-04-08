import { createTodo, deleteTodo, updateTodo } from '../api/client';
import { readQueue, type QueueAction } from './queue';

let isSyncInProgress = false;

async function sendAction(action: QueueAction): Promise<void> {
  if (action.type === 'create') {
    await createTodo(action.payload.title);
    return;
  }

  if (action.type === 'update') {
    const { id, ...patch } = action.payload;
    await updateTodo(id, patch);
    return;
  }

  await deleteTodo(action.payload.id);
}

export async function syncQueue(): Promise<QueueAction[]> {
  if (isSyncInProgress) {
    return readQueue();
  }

  isSyncInProgress = true;

  try {
    const queue = readQueue();
    const rest: QueueAction[] = [];

    for (const [index, action] of queue.entries()) {
      try {
        await sendAction(action);
      } catch {
        rest.push(...queue.slice(index));
        break;
      }
    }

    return rest;
  } finally {
    isSyncInProgress = false;
  }
}
