import { dialog } from 'electron';
import fs from 'fs';
import os from 'os';
import { FileSaver } from './file-saver';

/**
 * Factory to create FileSaver instance with real Node.js/Electron dependencies
 */
export function createFileSaver(): FileSaver {
  return new FileSaver(dialog as any, fs as any, os as any);
}
