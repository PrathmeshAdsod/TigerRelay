import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
// Keep private SQLite data outside a checkout that may sync to a shared drive.
export function dataDirectory() {
  if (process.env.TIGERRELAY_DATA_DIR)
    return resolve(process.env.TIGERRELAY_DATA_DIR)
  if (process.platform === 'win32')
    return join(
      process.env.LOCALAPPDATA ?? join(homedir(), 'AppData', 'Local'),
      'TigerRelay',
    )
  if (process.platform === 'darwin')
    return join(homedir(), 'Library', 'Application Support', 'TigerRelay')
  return join(
    process.env.XDG_DATA_HOME ?? join(homedir(), '.local', 'share'),
    'tigerrelay',
  )
}
