import { describe, expect, it } from 'vitest';
import { supportedRuntime } from '../../src/agents/doctor.js';

describe('supportedRuntime', () => {
  it.each(['22.12.0', '22.23.5', '24.0.0', '24.23.0', '26.0.0', '26.14.0'])(
    'accepts the tested LTS line %s',
    (version) => {
      expect(supportedRuntime(version)).toBe(true);
    },
  );

  it.each(['22.11.9', '20.18.0', '23.5.0', '25.1.0', '27.0.0', 'not-a-version'])(
    'rejects %s, which CI does not test',
    (version) => {
      expect(supportedRuntime(version)).toBe(false);
    },
  );
});
