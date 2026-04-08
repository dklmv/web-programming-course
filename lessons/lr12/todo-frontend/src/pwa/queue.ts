export type QueueAction =
  | {
      id: string;
      type: 'create';
      payload: {
        title: string;
      };
      ts: number;
    }
  | {
      id: string;
      type: 'update';
      payload: {
        id: number;
        done?: boolean;
        title?: string;
      };
      ts: number;
    }
  | {
      id: string;
      type: 'delete';
      payload: {
        id: number;
      };
      ts: number;
    };

const QUEUE_KEY = 'offline_queue';

export function readQueue(): QueueAction[] {
  if (typeof window === 'undefined') {
    return [];
  }

  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as QueueAction[]) : [];
  } catch {
    return [];
  }
}

export function writeQueue(items: QueueAction[]): void {
  if (typeof window === 'undefined') {
    return;
  }

  localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
}

export function pushQueue(action: Omit<QueueAction, 'id' | 'ts'>): QueueAction[] {
  const item: QueueAction = {
    id: crypto.randomUUID(),
    ts: Date.now(),
    ...action,
  } as QueueAction;

  const next = [...readQueue(), item];
  writeQueue(next);
  return next;
}
