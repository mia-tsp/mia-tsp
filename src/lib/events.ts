import { EventEmitter } from "node:events";

const globalEvents = globalThis as typeof globalThis & { __miaWorkspaceEvents?: EventEmitter };

export const workspaceEvents = globalEvents.__miaWorkspaceEvents ?? new EventEmitter();
workspaceEvents.setMaxListeners(0);
globalEvents.__miaWorkspaceEvents = workspaceEvents;

export function broadcastWorkspaceChange() {
  // Events are signals only. The client fetches its own permission-filtered snapshot.
  workspaceEvents.emit("change");
}
