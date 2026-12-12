import { describe, expect, it } from 'bun:test'
import { Logger } from '../src'

describe('Logger inline markdown formatting', () => {
  it('preserves underscores inside snake_case env vars and filenames while formatting _italic_', () => {
    const logger = new Logger('test', { writeToFile: false, colors: true })
    const format = (logger as unknown as { formatMarkdown: (input: string) => string }).formatMarkdown.bind(logger)

    const envLine = 'set HCLOUD_TOKEN in .env.production and make sure ~/.ssh/id_ed25519.pub exists.'
    expect(format(envLine)).toBe(envLine)

    const pragmaLine = 'No orphan rows (PRAGMA foreign_key_check clean)'
    expect(format(pragmaLine)).toBe(pragmaLine)

    const italicLine = 'This is _emphasized_ text.'
    expect(format(italicLine)).toContain('\x1B[3memphasized\x1B[0m')
  })
})
