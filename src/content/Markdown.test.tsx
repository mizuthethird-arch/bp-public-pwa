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

  it('draws the images uploaded in the panel, with their description', () => {
    render(<Markdown text={'Antes ![La barra en 1962](/media/content/abc-1/1600.webp) después'} />)
    expect(screen.getByRole('img', { name: 'La barra en 1962' })).toHaveAttribute(
      'src',
      '/media/content/abc-1/1600.webp',
    )
  })

  it.each([
    'https://evil.test/x.webp',
    '//evil.test/x.webp',
    '/media/content/../1600.webp',
    '/media/content/x/original',
    'javascript:alert(1)',
    'data:image/png;base64,AA',
  ])('leaves only the description of the image %s', (url) => {
    const { container } = render(<Markdown text={`![Foto](${url})`} />)
    expect(container.querySelector('img, a')).toBeNull()
    expect(container).toHaveTextContent('Foto')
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
