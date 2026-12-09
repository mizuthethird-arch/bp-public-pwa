import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Markdown } from './Markdown'

describe('Markdown', () => {
  it('draws headings, paragraphs, lists, bold and safe links', () => {
    render(
      <Markdown
        text={
          '# Título\n## Sub\nUna línea\nsigue.\n- uno\n- **dos**\nVer [mapa](https://maps.test) y [carta](/carta).'
        }
      />,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Título' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Sub' })).toBeInTheDocument()
    expect(screen.getByText('Una línea sigue.')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByRole('link', { name: 'mapa' })).toHaveAttribute('href', 'https://maps.test')
    expect(screen.getByRole('link', { name: 'carta' })).toHaveAttribute('href', '/carta')
  })

  it('never links other schemes and never runs HTML', () => {
    const { container } = render(
      <Markdown
        text={'[a](javascript:alert(1)) [b](//evil.test)\n\n<img src=x onerror=alert(1)>\n- x\nfin'}
      />,
    )
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(container.querySelector('img')).toBeNull()
  })
})
