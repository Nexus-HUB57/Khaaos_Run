/**
 * Buffer bounded de eventos autoritativos de uma sala.
 *
 * O buffer não substitui o snapshot da sala. Quando o cursor solicitado já
 * saiu da janela, replayAfter retorna null e o consumidor deve pedir snapshot.
 */
export type RoomEventEnvelope<T> = {
  seq: number;
  event: T;
};

export class RoomEventReplay<T> {
  private readonly capacity: number;
  private readonly events: RoomEventEnvelope<T>[] = [];
  private nextSequence = 1;
  private acknowledgedSequence = 0;

  constructor(capacity = 256) {
    if (!Number.isInteger(capacity) || capacity < 1) {
      throw new Error("RoomEventReplay capacity must be a positive integer");
    }
    this.capacity = capacity;
  }

  append(event: T): RoomEventEnvelope<T> {
    const envelope = { seq: this.nextSequence++, event };
    this.events.push(envelope);
    if (this.events.length > this.capacity) this.events.shift();
    return envelope;
  }

  acknowledge(sequence: number): number {
    if (!Number.isSafeInteger(sequence) || sequence < 0) return this.acknowledgedSequence;
    this.acknowledgedSequence = Math.max(
      this.acknowledgedSequence,
      Math.min(sequence, this.latestSequence),
    );
    return this.acknowledgedSequence;
  }

  replayAfter(sequence: number): RoomEventEnvelope<T>[] | null {
    if (!Number.isSafeInteger(sequence) || sequence < 0) return null;
    const oldestSequence = this.events[0]?.seq ?? this.nextSequence;
    if (sequence < oldestSequence - 1) return null;
    return this.events.filter((entry) => entry.seq > sequence);
  }

  get latestSequence(): number {
    return this.nextSequence - 1;
  }

  get oldestSequence(): number | null {
    return this.events[0]?.seq ?? null;
  }

  get acknowledged(): number {
    return this.acknowledgedSequence;
  }

  clear(): void {
    this.events.length = 0;
    this.acknowledgedSequence = 0;
  }
}
