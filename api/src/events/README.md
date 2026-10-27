# Events

- `bus.ts`: the `EventBus`. `SessionService` publishes each Session's events on a Redis channel (`events:{code}`), and the `/sessions/{code}/events` endpoint subscribes to stream them to Members as Server-Sent Events. Redis pub/sub means it works across several API processes.
