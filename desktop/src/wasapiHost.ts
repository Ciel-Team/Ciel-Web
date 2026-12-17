import { createRequire } from 'node:module';
import type { ExclusiveState } from './exclusiveAudio';

// Native audio runs in this utility process so a driver or addon fault cannot
// terminate the player. Commands are serialized across asynchronous starts/stops.
interface NativeAudio {
  listDevices(): unknown;
  startAsync(options: unknown): Promise<unknown>;
  stopAsync(): Promise<void>;
  pause(): void;
  resume(): void;
  seek(sec: number): void;
  getState(): ExclusiveState;
}

const port = process.parentPort;
const native = createRequire(__filename)(process.argv[2]!) as NativeAudio;
let queue = Promise.resolve();
port.on('message', ({ data }: { data: { id: number; command: string; args: unknown[] } }) => {
  queue = queue.then(async () => {
    const { id, command, args } = data;
    try {
      let result: unknown;
      switch (command) {
        case 'devices': result = native.listDevices(); break;
        case 'start': result = await native.startAsync(args[0]); break;
        case 'stop': result = await native.stopAsync(); break;
        case 'pause': native.pause(); break;
        case 'resume': native.resume(); break;
        case 'seek': native.seek(Number(args[0])); break;
        case 'state': result = native.getState(); break;
        default: throw new Error('Unknown audio command');
      }
      port.postMessage({ id, result });
    } catch (error) {
      port.postMessage({ id, error: error instanceof Error ? error.message : 'Native audio failed' });
    }
  });
});
