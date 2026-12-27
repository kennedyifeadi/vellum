/** @jest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

jest.mock('next/image', () => ({
  __esModule: true,
  default: ({ alt }: { alt: string }) => <span role="img" aria-label={alt} />,
}));
jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ href, children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

import Navbar from '@/components/shared/Navbar';
import Footer from '@/components/shared/Footer';

// The footer reveals itself on scroll; jsdom has no IntersectionObserver.
globalThis.IntersectionObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
} as unknown as typeof IntersectionObserver;

afterEach(cleanup);

const linksIn = (element: HTMLElement) =>
  within(element)
    .getAllByRole('link')
    .map((link) => [link.textContent?.trim(), link.getAttribute('href')]);

const hrefs = () => linksIn(document.body).map(([, href]) => href);

describe('the site has no About page', () => {
  it('so the nav bar does not link to one', () => {
    render(<Navbar />);

    expect(hrefs()).toContain('/pricing');
    expect(hrefs()).not.toContain('/about');
  });

  it('so the mobile menu does not link to one', () => {
    render(<Navbar />);
    fireEvent.click(screen.getByRole('button', { name: 'Toggle menu' }));

    expect(screen.getByRole('link', { name: 'Contact' })).toBeTruthy();
    expect(hrefs()).not.toContain('/about');
  });

  it("so the footer's Company column holds Security and Contact", () => {
    render(<Footer />);

    const company = screen.getByText('Company').parentElement as HTMLElement;
    expect(linksIn(company)).toEqual([
      ['Security', '/security'],
      ['Contact', '/contact'],
    ]);
    expect(hrefs()).not.toContain('/about');
  });
});
