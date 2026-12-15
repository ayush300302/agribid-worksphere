import asyncio
from collections import defaultdict
from threading import Lock
from typing import Any


def _enqueue_nowait(queue: asyncio.Queue[dict[str, Any]], payload: dict[str, Any]) -> None:
    if queue.full():
        try:
            queue.get_nowait()
        except asyncio.QueueEmpty:
            pass
    try:
        queue.put_nowait(payload)
    except asyncio.QueueFull:
        pass


class NotificationBroker:
    """Thread-safe in-memory pub/sub broker bridging sync SQLAlchemy commits to async SSE streams."""

    def __init__(self) -> None:
        self._lock = Lock()
        self._subscribers: dict[
            int, list[tuple[asyncio.AbstractEventLoop, asyncio.Queue[dict[str, Any]]]]
        ] = defaultdict(list)

    def subscribe(self, user_id: int) -> asyncio.Queue[dict[str, Any]]:
        loop = asyncio.get_running_loop()
        queue: asyncio.Queue[dict[str, Any]] = asyncio.Queue(maxsize=100)
        with self._lock:
            self._subscribers[user_id].append((loop, queue))
        return queue

    def unsubscribe(
        self,
        user_id: int,
        queue: asyncio.Queue[dict[str, Any]],
    ) -> None:
        with self._lock:
            entries = self._subscribers.get(user_id)
            if not entries:
                return
            remaining = [(loop, q) for loop, q in entries if q is not queue]
            if remaining:
                self._subscribers[user_id] = remaining
            else:
                self._subscribers.pop(user_id, None)

    def publish_from_thread(self, user_id: int, payload: dict[str, Any]) -> None:
        with self._lock:
            targets = list(self._subscribers.get(user_id, ()))

        for loop, queue in targets:
            if not loop.is_closed():
                loop.call_soon_threadsafe(_enqueue_nowait, queue, payload)


notification_broker = NotificationBroker()

