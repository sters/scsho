import { desktopCapturer, screen } from 'electron';
import { ScreenCapture, type DesktopCapturer, type Screen } from './screen-capture';

/**
 * Factory to create ScreenCapture instance with real Electron dependencies
 */
export function createScreenCapture(): ScreenCapture {
  return new ScreenCapture(
    desktopCapturer as unknown as DesktopCapturer,
    screen as unknown as Screen
  );
}
