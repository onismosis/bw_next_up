/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { TallyTable } from './TallyTable'

const rows = [
  { id: 1, name: 'Alex', lead_count: 1, bgv_count: 8, instrumentalist_count: 2, total: 11 },
  { id: 2, name: 'Blair', lead_count: 4, bgv_count: 0, instrumentalist_count: 3, total: 7 },
  { id: 3, name: 'Casey', lead_count: 0, bgv_count: 0, instrumentalist_count: 0, total: 0 },
]

function bodyCells() {
  return screen
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    )
}

afterEach(() => {
  cleanup()
})

describe('tally role totals and sorting', () => {
  it.each([
    {
      role: 'Lead',
      expected: [
        ['Blair', '4', '4'],
        ['Alex', '1', '1'],
        ['Casey', '0', '0'],
      ],
    },
    {
      role: 'BGV',
      expected: [
        ['Alex', '8', '8'],
        ['Blair', '0', '0'],
        ['Casey', '0', '0'],
      ],
    },
    {
      role: 'Instrumentalist',
      expected: [
        ['Blair', '3', '3'],
        ['Alex', '2', '2'],
        ['Casey', '0', '0'],
      ],
    },
  ])('uses only $role assignments for filtered totals and ranking', ({ role, expected }) => {
    render(<TallyTable rows={rows} />)
    fireEvent.click(screen.getByRole('button', { name: role }))
    expect(bodyCells()).toEqual(expected)
  })

  it('sorts role totals ascending and restores all-role totals on All', () => {
    render(<TallyTable rows={rows} />)
    fireEvent.click(screen.getByRole('button', { name: 'Lead' }))
    fireEvent.click(screen.getByRole('columnheader', { name: /Total/ }))
    expect(bodyCells().map((cells) => [cells[0], cells.at(-1)])).toEqual([
      ['Casey', '0'],
      ['Alex', '1'],
      ['Blair', '4'],
    ])
    fireEvent.click(screen.getByRole('button', { name: 'All' }))
    expect(bodyCells().map((cells) => [cells[0], cells.at(-1)])).toEqual([
      ['Casey', '0'],
      ['Blair', '7'],
      ['Alex', '11'],
    ])
  })

  it('does not keep sorting by a hidden role after the filter changes', () => {
    render(<TallyTable rows={rows} />)
    fireEvent.click(screen.getByRole('columnheader', { name: 'BGV' }))
    fireEvent.click(screen.getByRole('button', { name: 'Lead' }))
    expect(bodyCells()[0]).toEqual(['Blair', '4', '4'])
  })

  it('keeps name sorting available and never mutates the supplied totals', () => {
    render(<TallyTable rows={rows} />)
    fireEvent.click(screen.getByRole('button', { name: 'Lead' }))
    fireEvent.click(screen.getByRole('columnheader', { name: 'Name' }))
    fireEvent.click(screen.getByRole('columnheader', { name: /Name/ }))
    expect(bodyCells().map((cells) => cells[0])).toEqual(['Alex', 'Blair', 'Casey'])
    expect(rows.map((row) => row.total)).toEqual([11, 7, 0])
  })
})
