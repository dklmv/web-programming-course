import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { createTodo, deleteTodo, fetchTodos, updateTodo, type Todo } from './api/client';
import { useNetworkStatus } from './pwa/network-status';
import { pushQueue, readQueue, writeQueue, type QueueAction } from './pwa/queue';
import { syncQueue } from './pwa/sync';

type SyncStatus = 'idle' | 'syncing' | 'error';

function toLocalText(value: string) {
  const normalized = value.includes(' ') ? value.replace(' ', 'T') : value;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString('ru-RU');
}

function syncStatusText(status: SyncStatus): string {
  if (status === 'syncing') {
    return 'syncing';
  }

  if (status === 'error') {
    return 'error';
  }

  return 'idle';
}

export default function App() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [message, setMessage] = useState<string>('');
  const [inputValue, setInputValue] = useState<string>('');
  const [queueActions, setQueueActions] = useState<QueueAction[]>(() => readQueue());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const isOnline = useNetworkStatus();
  const previousOnlineRef = useRef<boolean>(isOnline);

  const refreshFromServer = useCallback(async () => {
    const nextTodos = await fetchTodos();
    setTodos(nextTodos);
  }, []);

  const reloadQueue = useCallback(() => {
    setQueueActions(readQueue());
  }, []);

  const runSync = useCallback(async () => {
    if (!isOnline) {
      setMessage('Нет сети. Синхронизация недоступна.');
      return;
    }

    if (readQueue().length === 0) {
      reloadQueue();
      setSyncStatus('idle');
      setMessage('Очередь пуста.');
      return;
    }

    setSyncStatus('syncing');
    setMessage('Синхронизация очереди...');

    try {
      const rest = await syncQueue();
      writeQueue(rest);
      reloadQueue();
      await refreshFromServer();

      if (rest.length === 0) {
        setSyncStatus('idle');
        setMessage('Очередь синхронизирована.');
      } else {
        setSyncStatus('error');
        setMessage('Часть действий осталась в очереди.');
      }
    } catch {
      setSyncStatus('error');
      setMessage('Синхронизация завершилась ошибкой.');
    }
  }, [isOnline, refreshFromServer, reloadQueue]);

  const onCreate = useCallback(
    async (title: string) => {
      const trimmed = title.trim();
      if (!trimmed) return;

      if (navigator.onLine) {
        try {
          await createTodo(trimmed);
          await refreshFromServer();
          setMessage('Задача добавлена.');
          return;
        } catch {
          setQueueActions(pushQueue({ type: 'create', payload: { title: trimmed } }));
          setMessage('Сеть недоступна. Действие добавлено в очередь.');
          return;
        }
      }

      setQueueActions(pushQueue({ type: 'create', payload: { title: trimmed } }));
      setMessage('Нет сети. Действие добавлено в очередь.');
    },
    [refreshFromServer]
  );

  const onToggle = useCallback(
    async (todo: Todo) => {
      const nextDone = !todo.done;

      if (navigator.onLine) {
        try {
          await updateTodo(todo.id, { done: nextDone });
          await refreshFromServer();
          setMessage('Статус обновлен.');
          return;
        } catch {
          setQueueActions(pushQueue({ type: 'update', payload: { id: todo.id, done: nextDone } }));
          setMessage('Сеть недоступна. Действие добавлено в очередь.');
          return;
        }
      }

      setQueueActions(pushQueue({ type: 'update', payload: { id: todo.id, done: nextDone } }));
      setMessage('Нет сети. Действие добавлено в очередь.');
    },
    [refreshFromServer]
  );

  const onDelete = useCallback(
    async (todo: Todo) => {
      if (navigator.onLine) {
        try {
          await deleteTodo(todo.id);
          await refreshFromServer();
          setMessage('Задача удалена.');
          return;
        } catch {
          setQueueActions(pushQueue({ type: 'delete', payload: { id: todo.id } }));
          setMessage('Сеть недоступна. Действие добавлено в очередь.');
          return;
        }
      }

      setQueueActions(pushQueue({ type: 'delete', payload: { id: todo.id } }));
      setMessage('Нет сети. Действие добавлено в очередь.');
    },
    [refreshFromServer]
  );

  const onSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const value = inputValue;
      setInputValue('');
      await onCreate(value);
    },
    [inputValue, onCreate]
  );

  useEffect(() => {
    let cancelled = false;

    const bootstrap = async () => {
      try {
        await refreshFromServer();
        reloadQueue();
      } catch {
        if (!cancelled) {
          setMessage('Не удалось загрузить данные. Проверьте, что backend запущен.');
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void bootstrap();

    return () => {
      cancelled = true;
    };
  }, [refreshFromServer, reloadQueue]);

  useEffect(() => {
    const wasOnline = previousOnlineRef.current;
    if (wasOnline === isOnline) {
      return;
    }

    previousOnlineRef.current = isOnline;

    if (!isOnline) {
      setMessage('Нет сети. Действия будут сохраняться в локальную очередь.');
      return;
    }

    if (readQueue().length > 0) {
      setMessage('Сеть восстановлена. Запускаем синхронизацию.');
      void runSync();
      return;
    }

    setMessage('Сеть восстановлена.');
  }, [isOnline, runSync]);

  return (
    <main className="app">
      <header className="header">
        <h1>Offline App</h1>
        <span className={`badge ${isOnline ? 'online' : 'offline'}`}>{isOnline ? 'online' : 'offline'}</span>
      </header>

      <p className="muted">Есть: online CRUD. Реализовано: PWA, offline-очередь и синхронизация после reconnect.</p>

      <form className="toolbar" onSubmit={onSubmit}>
        <input
          type="text"
          maxLength={200}
          placeholder="Новая задача"
          required
          value={inputValue}
          onChange={(event) => setInputValue(event.target.value)}
        />
        <button type="submit">Добавить</button>
        <button type="button" onClick={() => void runSync()} disabled={!isOnline || queueActions.length === 0 || syncStatus === 'syncing'}>
          {syncStatus === 'syncing' ? 'Синхронизация...' : 'Синхронизировать'}
        </button>
      </form>

      <section className="meta">
        <span className="badge">Офлайн-очередь: {queueActions.length}</span>
        <span className={`badge ${syncStatus}`}>sync: {syncStatusText(syncStatus)}</span>
      </section>

      <section className="todo-note">
        <p>Офлайн-действия сохраняются в localStorage и отправляются на backend после события online.</p>
      </section>

      {message ? <div className="message">{message}</div> : null}
      {isLoading ? <p>Загрузка...</p> : null}
      {!isLoading && todos.length === 0 ? <div className="empty">Пока нет задач</div> : null}

      <ul className="list">
        {todos.map((todo) => (
          <li className="item" key={todo.id}>
            <button type="button" onClick={() => void onToggle(todo)}>
              {todo.done ? '✅' : '⬜'}
            </button>
            <div>
              <div className={todo.done ? 'done' : ''}>{todo.title}</div>
              <div className="hint">Сервер · {toLocalText(todo.updatedAt)}</div>
            </div>
            <button type="button" onClick={() => void onDelete(todo)}>
              Удалить
            </button>
            <span className="hint">#{todo.id}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
