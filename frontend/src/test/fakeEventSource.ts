// Stands in for the browser's EventSource (jsdom has none). Install with
// `vi.stubGlobal('EventSource', FakeEventSource)` and drive it with `emit`.
export class FakeEventSource {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSED = 2;
  static instances: FakeEventSource[] = [];

  url: string;
  closed = false;
  readyState = FakeEventSource.CONNECTING;
  private listeners = new Map<string, ((event: MessageEvent) => void)[]>();

  constructor(url: string) {
    this.url = url;
    FakeEventSource.instances.push(this);
  }

  addEventListener(type: string, listener: (event: MessageEvent) => void) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  close() {
    this.closed = true;
    this.readyState = FakeEventSource.CLOSED;
  }

  // The connection is up.
  open() {
    this.readyState = FakeEventSource.OPEN;
    this.emit('open', '');
  }

  // A connection error. `gaveUp` is how the browser reports a non-200 answer: it stops for good.
  // Otherwise the browser is reconnecting by itself.
  fail(gaveUp: boolean) {
    this.readyState = gaveUp ? FakeEventSource.CLOSED : FakeEventSource.CONNECTING;
    this.emit('error', '');
  }

  // Delivers a server message of this event type, the way the browser would.
  emit(type: string, data: string) {
    for (const listener of this.listeners.get(type) ?? []) listener(new MessageEvent(type, { data }));
  }
}
