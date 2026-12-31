import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

export function plan(main = 'origin/main', dev = 'origin/dev', cwd = process.cwd()) {
  const git = (...args) =>
    execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }).trim()
  const history = (ref) => git('rev-list', '--reverse', '--first-parent', '--parents', ref).split('\n')
  const changes = new Set(git('log', '--first-parent', '--format=%H', main, '--', 'MAJOR').split('\n'))
  const releases = []
  let major = 0,
    minor = 0
  function addDev(tip, base) {
    // Exclude all ancestry of main, even when dev has not merged main back.
    const commits = git('rev-list', '--first-parent', '--reverse', tip, '^' + base)
      .split('\n')
      .filter(Boolean)
    commits.forEach((sha, i) => releases.push({ sha, version: [major, minor, i + 1].join('.'), dev: true }))
  }
  const trunk = history(main)
  for (const entry of trunk) {
    const [sha, parent, topic, extra] = entry.split(' ')
    if (extra) throw new Error('Only two-parent merges are supported')
    if (topic) addDev(topic, parent)
    if (!parent || changes.has(sha)) {
      const n = Number(git('show', sha + ':MAJOR'))
      if (n !== major + 1) throw new Error('MAJOR must increase by one at ' + sha)
      major = n
      minor = 0
    } else minor++
    releases.push({ sha, version: [major, minor, 0].join('.'), dev: false })
  }
  if (git('branch', '--all', '--list', dev, 'remotes/' + dev)) addDev(dev, main)
  return releases
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(plan()))
}
