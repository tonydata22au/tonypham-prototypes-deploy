// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, act, waitFor } from '@testing-library/react';
import { atlas } from '@/lib/state/atlas-store';

vi.mock('@/components/canvas/AtlasCanvas', () => ({ AtlasCanvas: () => null }));
import Page from '@/app/page';

afterEach(() => { act(() => atlas.closeDrawer()); cleanup(); });

describe('catalog in the page', () => {
  it('a search pick closes the catalog so the method panel shows', async () => {
    render(<Page />);
    fireEvent.click(screen.getByRole('button', { name: 'Catalog' }));
    expect(screen.getByRole('dialog', { name: 'Technique catalog' })).toBeTruthy();
    await act(async () => { await atlas.openMethod('mean'); });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Technique catalog' })).toBeNull());
    expect(await screen.findByRole('dialog')).toBeTruthy(); // the method panel
  });

  it('focus returns to the Catalog button when a method opened from the catalog closes', async () => {
    render(<Page />);
    const btn = screen.getByRole('button', { name: 'Catalog' });
    btn.focus();
    fireEvent.click(btn);
    const dialog = screen.getByRole('dialog', { name: 'Technique catalog' });
    fireEvent.click(dialog.querySelector('li button') as HTMLElement);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Technique catalog' })).toBeNull());
    await act(async () => { atlas.closeDrawer(); });
    await waitFor(() => expect(document.activeElement).toBe(btn));
  });
});
