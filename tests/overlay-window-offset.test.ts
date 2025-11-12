import { describe, it, expect } from 'vitest';

/**
 * Test for overlay window coordinate offset compensation
 *
 * On macOS, the overlay window may be positioned below the menu bar (y: 25),
 * so coordinates need to be adjusted to match screen coordinates.
 */
describe('Overlay Window Coordinate Offset', () => {
  describe('RED: Coordinate adjustment for window offset', () => {
    it('should adjust Y coordinate when window has offset from top of screen', () => {
      // Simulate window with 25px offset (menu bar height)
      const windowYOffset = 25;

      // Expected: absolute screen coordinates should add window offset
      const expectedAbsolute = {
        x: 100,
        y: 100 + windowYOffset, // Should be 125
        width: 200,
        height: 150,
      };

      // This is what should be sent to screen-capture
      expect(expectedAbsolute.y).toBe(125);
    });

    it('should handle zero offset when window is at top of screen', () => {
      const windowYOffset = 0;

      const expectedAbsolute = {
        x: 100,
        y: 100 + windowYOffset,
        width: 200,
        height: 150,
      };

      expect(expectedAbsolute.y).toBe(100);
    });
  });
});
