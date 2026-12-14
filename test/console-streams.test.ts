import { describe, expect, it } from 'bun:test'
import process from 'node:process'

const loggerUrl = new URL('../src/logger.ts', import.meta.url).href

describe('console output streams', () => {
  for (const mode of [
    { name: 'piped output', tty: false, fancy: true, noColor: false },
    { name: 'styled terminal output', tty: true, fancy: true, noColor: false },
    { name: 'terminal output with NO_COLOR', tty: true, fancy: true, noColor: true },
    { name: 'terminal output with fancy disabled', tty: true, fancy: false, noColor: false },
  ]) {
    it(`routes levels and error stacks correctly for ${mode.name}`, async () => {
      // Capture real stdout/stderr in a child process so other tests' console
      // mocks and browser globals cannot influence the result.
      const child = Bun.spawn([process.execPath, '--eval', `
        Object.defineProperty(process.stdout, 'isTTY', { value: ${mode.tty} })
        Object.defineProperty(process.stderr, 'isTTY', { value: ${mode.tty} })
        const { Logger } = await import(${JSON.stringify(loggerUrl)})
        const logger = new Logger('streams', {
          level: 'debug', writeToFile: false, fancy: ${mode.fancy},
        })
        try {
          await logger.debug('stream-debug-marker')
          await logger.info('stream-info-marker')
          await logger.success('stream-success-marker')
          await logger.warn('stream-warning-marker')
          const failure = new Error('stream-error-marker')
          failure.stack = 'Error: stream-error-marker\\n    at stream-stack-marker'
          await logger.error(failure)
        }
        finally {
          await logger.destroy()
        }
      `], {
        env: {
          ...process.env,
          NODE_ENV: 'test',
          NO_COLOR: mode.noColor ? '1' : undefined,
          FORCE_COLOR: undefined,
        },
        stdout: 'pipe',
        stderr: 'pipe',
      })

      try {
        const [stdout, stderr, exitCode] = await Promise.all([
          new Response(child.stdout).text(),
          new Response(child.stderr).text(),
          child.exited,
        ])
        expect(exitCode).toBe(0)

        for (const level of ['debug', 'info', 'success']) {
          expect(stdout).toContain(`stream-${level}-marker`)
          expect(stderr).not.toContain(`stream-${level}-marker`)
        }
        for (const level of ['warning', 'error', 'stack']) {
          expect(stderr).toContain(`stream-${level}-marker`)
          expect(stdout).not.toContain(`stream-${level}-marker`)
        }

        // Verify the test actually exercised the intended formatting branch.
        expect(stdout.includes('\u001B[')).toBe(mode.tty && mode.fancy && !mode.noColor)
      }
      finally {
        child.kill()
      }
    })
  }
})
