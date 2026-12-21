// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup, within, fireEvent } from '@testing-library/react';
import type { FixedConstant, MethodDetail } from '@/content/types';
import mad from '@/content/q01/methods/mad';
import { SandboxPanel } from '@/components/sandbox/SandboxPanel';
import { ConstantCallout } from '@/components/drawer/ConstantCallout';
import { AboutPanel } from '@/components/shell/AboutPanel';
import { MethodDrawer } from '@/components/drawer/MethodDrawer';

afterEach(cleanup);

const fixture = (kind: FixedConstant['kind']): FixedConstant => ({
  key: 'k', value: '1.5', kind, promise: 'A promise.', whatItIs: 'What it is.', appliesWhen: ['First?', 'Second?'],
  example: 'An example.', takeaway: 'A takeaway.', sourceUrl: 'https://example.com/src',
});

describe('slider help lines and cleaning list (mad)', () => {
  it('describes each slider with both lines', () => {
    render(<SandboxPanel detail={mad as MethodDetail} />);
    const slider = screen.getByRole('slider', { name: 'How many values' });
    const ids = (slider.getAttribute('aria-describedby') ?? '').split(' ');
    const text = ids.map((id) => document.getElementById(id)?.textContent ?? '').join(' ');
    expect(text).toContain('In business terms:');
    expect(text).toContain('From your data:');
  });
  it('lists 2 to 3 cleaning steps under the fixed heading', () => {
    render(<SandboxPanel detail={mad as MethodDetail} />);
    const list = screen.getByRole('list', { name: 'Before you trust the number' });
    expect(within(list).getAllByRole('listitem').length).toBeGreaterThanOrEqual(2);
    expect(within(list).getAllByRole('listitem').length).toBeLessThanOrEqual(3);
  });
  it('a sliderHelp override replaces the shared text', () => {
    const d = { ...mad, sandbox: { ...mad.sandbox, sliderHelp: { n: { meaning: 'OVERRIDE MEANING', fromData: 'OVERRIDE DATA' } } } } as MethodDetail;
    render(<SandboxPanel detail={d} />);
    expect(screen.getByText(/OVERRIDE MEANING/)).toBeTruthy();
    expect(screen.getByText(/OVERRIDE DATA/)).toBeTruthy();
  });
});

describe('ConstantCallout', () => {
  it('shows the mad callout in spec order', () => {
    render(<ConstantCallout c={mad.fixedConstants![0]} />);
    expect(screen.getByRole('heading', { name: 'Fixed constant · 1.4826' })).toBeTruthy();
    expect(screen.getByText('Fixed by the formula')).toBeTruthy();
    expect(screen.getByText('When does it apply?')).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByRole('link', { name: /source/i }).getAttribute('href')).toContain('wikipedia');
  });
  it('labels a convention', () => {
    render(<ConstantCallout c={fixture('convention')} />);
    expect(screen.getByText('A common choice, not a rule')).toBeTruthy();
    expect(screen.queryByText('Fixed by the formula')).toBeNull();
  });
});

describe('About panel', () => {
  it('credits Untools', () => {
    render(<AboutPanel onClose={() => {}} />);
    expect(screen.getByText('Explanation layout inspired by Untools.')).toBeTruthy();
  });
});

describe('focus trap', () => {
  it('About panel: Tab from the last control wraps to the first, Shift+Tab from the first wraps to the last', () => {
    render(<AboutPanel onClose={() => {}} />);
    const close = screen.getByRole('button', { name: 'Close' });
    close.focus();
    fireEvent.keyDown(close, { key: 'Tab' });
    expect(document.activeElement).toBe(close); // one control: it is both first and last
    fireEvent.keyDown(close, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(close);
  });
  it('wraps past a select or textarea that ends the panel', async () => {
    const { trapTab } = await import('@/lib/focus-trap');
    const root = document.createElement('div');
    root.innerHTML = '<button id="a">a</button><select id="s"><option>1</option></select><textarea id="t"></textarea>';
    document.body.append(root);
    const t = root.querySelector('#t') as HTMLElement, a = root.querySelector('#a') as HTMLElement;
    t.focus();
    const ev = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
    trapTab(ev, root);
    expect(ev.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(a);
    root.remove();
  });
});

describe('Try it tab', () => {
  it('shows the callout for mad', async () => {
    render(<MethodDrawer methodId="mad" tab="try" />);
    expect(await screen.findByRole('heading', { name: 'Fixed constant · 1.4826' })).toBeTruthy();
  });
  it('resets the scroll when the method changes on the same tab', async () => {
    const { rerender } = render(<MethodDrawer methodId="mad" tab="result" />);
    const dlg = await screen.findByRole('dialog');
    await screen.findByRole('tab', { name: 'Result' });
    dlg.scrollTop = 150;
    rerender(<MethodDrawer methodId="median" tab="result" />);
    expect(dlg.scrollTop).toBe(0);
    fireEvent.scroll(dlg);
  });
});
