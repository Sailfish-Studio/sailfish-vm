import {test, vi} from 'vitest';
import assert from 'node:assert';
import Clock from '../../src/io/clock.js';
import Runtime from '../../src/engine/runtime.js';

test('spec', () => {
    const rt = new Runtime();
    const c = new Clock(rt);

    assert.strictEqual(typeof Clock, 'function');
    assert.strictEqual(typeof c, 'object');
    assert.strictEqual(typeof c.projectTimer, 'function');
    assert.strictEqual(typeof c.pause, 'function');
    assert.strictEqual(typeof c.resume, 'function');
    assert.strictEqual(typeof c.resetProjectTimer, 'function');
});

test('cycle', () => {
    vi.useFakeTimers({toFake: ['Date']});
    const rt = new Runtime();
    const c = new Clock(rt);

    assert.strictEqual(c.projectTimer(), 0);
    vi.advanceTimersByTime(100);
    rt._step();
    assert.strictEqual(c.projectTimer(), 0.1);

    c.resetProjectTimer();
    vi.advanceTimersByTime(100);
    // The timer shouldn't advance until all threads have been stepped
    assert.strictEqual(c.projectTimer(), 0);
    c.pause();
    assert.strictEqual(c.projectTimer(), 0);
    c.resume();
    assert.strictEqual(c.projectTimer(), 0);
});
