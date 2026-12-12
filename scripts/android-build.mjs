import { spawnSync } from 'node:child_process'

const windows = process.platform === 'win32'
const build = spawnSync(
  windows ? 'cmd.exe' : 'bash',
  windows ? ['/d', '/c', 'gradlew.bat', 'assembleDebug'] : ['./gradlew', 'assembleDebug'],
  { cwd: new URL('../android/', import.meta.url), stdio: 'inherit' },
)
if (build.error) console.error(build.error.message)
process.exitCode = build.status ?? 1
