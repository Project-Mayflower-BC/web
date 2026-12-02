import { describe, expect, it } from 'vitest';
import { precheckRecording } from './precheck';

const file = (name: string, body: string) => new File([body], name, { type: 'application/json' });

describe('precheckRecording', () => {
  it('accepts a Collector export', async () => {
    expect(await precheckRecording(file('game.json', '{"schema":"colonist-session-collector/v1","events":[]}'))).toBeNull();
  });

  it('rejects other files with a reason', async () => {
    expect(await precheckRecording(file('game.txt', '{}'))).toMatch(/\.json/);
    expect(await precheckRecording(file('game.json', 'not json'))).toMatch(/valid JSON/);
    expect(await precheckRecording(file('game.json', '{"schema":"other"}'))).toMatch(/Collector/);
    expect(await precheckRecording(file('game.json', 'null'))).toMatch(/Collector/);
  });
});
