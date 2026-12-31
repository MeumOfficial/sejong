import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { plan } from './plan.mjs'

test('batch push, repeated releases, major reset and resync', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'sejong-test-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const git = (...args) =>
    execFileSync(
      'git',
      [
        '-c',
        'user.name=Test',
        '-c',
        'user.email=test@example.org',
        '-c',
        'commit.gpgsign=false',
        '-c',
        'core.autocrlf=false',
        ...args,
      ],
      { cwd, stdio: 'pipe' },
    )
  const commit = (name) => git('commit', '-q', '--allow-empty', '-am', name)
  const number = (value) => writeFileSync(join(cwd, 'MAJOR'), value + '\n')
  const versions = () => plan('origin/main', 'origin/dev', cwd).map((x) => x.version)
  const sync = () => git('update-ref', 'refs/remotes/origin/dev', 'dev')
  function merge() {
    git('switch', 'main')
    git('merge', '--no-ff', 'dev', '-m', 'Release')
    git('update-ref', 'refs/remotes/origin/main', 'main')
    git('switch', 'dev')
  }
  git('init', '-b', 'main')
  number(1)
  git('add', 'MAJOR')
  commit('Initial')
  git('update-ref', 'refs/remotes/origin/main', 'main')
  assert.deepEqual(versions(), ['1.0.0'])
  git('switch', '-c', 'dev')
  sync()
  assert.deepEqual(versions(), ['1.0.0'])
  commit('one')
  commit('two')
  sync()
  const before = plan('origin/main', 'origin/dev', cwd)
  assert.deepEqual(versions(), ['1.0.0', '1.0.1', '1.0.2'])
  merge()
  assert.deepEqual(plan('origin/main', 'origin/dev', cwd).slice(0, 3), before)
  assert.deepEqual(versions().slice(3), ['1.1.0'])
  commit('three')
  sync()
  merge()
  assert.deepEqual(versions().slice(4), ['1.1.1', '1.2.0'])
  git('merge', '--ff-only', 'main')
  number(2)
  commit('major')
  sync()
  merge()
  commit('more')
  sync()
  assert.deepEqual(versions().slice(6), ['1.2.1', '2.0.0', '2.0.1'])
  assert.deepEqual(
    plan('origin/main', 'origin/dev', cwd).map((x) => x.dev),
    [false, true, true, false, true, false, true, false, true],
  )
})
