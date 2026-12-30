import { pool } from "../db";
import { roomManager } from "./roomManagerSingleton";
import {
  CieOutboxWorker,
  cieOpenedHandler,
  cieResultHandler,
  cieRosterLockedHandler,
} from "./cieOutboxWorker";

const worker = new CieOutboxWorker(pool, {
  CIE_OPENED: cieOpenedHandler((event) => roomManager.notifyCieRegistrationOpened(event)),
  CIE_ROSTER_LOCKED: cieRosterLockedHandler((request) => roomManager.ensureCieRoom(request)),
  CIE_RESULT: cieResultHandler((event) => roomManager.notifyCieResult(event)),
});

function isEnabled(): boolean {
  const configured = process.env.CIE_OUTBOX_WORKER_ENABLED;
  if (configured === "false") return false;
  return configured === "true" || process.env.CIE_SCHEDULER_ENABLED === "true";
}

/** Starts only after RoomManager.attach(); schema check and first poll fail fast. */
export async function startCieOutboxWorker(): Promise<boolean> {
  if (!isEnabled()) {
    console.info("[CieOutboxWorker] disabled (set CIE_OUTBOX_WORKER_ENABLED=true or enable CIE_SCHEDULER_ENABLED)");
    return false;
  }
  await worker.start();
  try {
    const recovered = await roomManager.recoverLockedCieRooms();
    if (recovered > 0) console.info("[CieOutboxWorker] recovered locked rooms", { recovered });
    return true;
  } catch (error) {
    await worker.stop();
    throw error;
  }
}

export async function stopCieOutboxWorker(): Promise<void> {
  await worker.stop();
}

export function getCieOutboxWorker(): CieOutboxWorker {
  return worker;
}
