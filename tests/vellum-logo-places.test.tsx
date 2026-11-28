/** @jest-environment jsdom */
import React from 'react';
import { cleanup, render, screen, within } from '@testing-library/react';
import { markCut, marksIn } from './helpers/vellumMark';

jest.mock('next/image', () => ({
  __esModule: true,
  default: ({ src }: { src: string }) => <span data-next-image={src} />,
}));
jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ href, children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));
jest.mock('next/navigation', () => ({ usePathname: () => '/dashboard' }));

import Navbar from '@/components/shared/Navbar';
import Footer from '@/components/shared/Footer';
import Sidebar from '@/components/dashboard/Sidebar';
import { VellumLogo } from '@/components/auth/AuthComponents';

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

// None of these places shows any other image, so no next/image at all is left of the raster logo.
const images = (container: HTMLElement) => Array.from(container.querySelectorAll('img, [data-next-image]'));

function expectLockup(element: HTMLElement) {
  const marks = marksIn(element);
  expect(marks).toHaveLength(1);
  // Every place sets the word at 24 px or under, and the regular cut's minimum size is 32 px.
  expect(markCut(marks[0])).toBe('small');
  expect(marks[0].getAttribute('aria-hidden')).toBe('true');
  expect(element.textContent?.trim()).toBe('Vellum');
}

const homeLink = () => screen.getAllByRole('link').find((link) => link.getAttribute('href') === '/') as HTMLElement;

describe('the Vellum logo', () => {
  it('is the mark beside the word in the nav bar', () => {
    const { container } = render(<Navbar />);

    expect(screen.getAllByRole('link', { name: 'Vellum' })[0]).toBe(homeLink());
    expectLockup(homeLink());
    expect(images(container)).toEqual([]);
  });

  it('is the mark beside the word in the footer', () => {
    const { container } = render(<Footer />);

    expect(screen.getByRole('link', { name: 'Vellum' })).toBe(homeLink());
    expectLockup(homeLink());
    expect(images(container)).toEqual([]);
  });

  it('is the mark beside the word in the dashboard sidebar and its mobile drawer', () => {
    const { container } = render(
      <Sidebar user={{ name: 'Ada' }} onSignOut={async () => {}} mobileOpen setMobileOpen={() => {}} />,
    );

    const marks = marksIn(container);
    expect(marks).toHaveLength(2);
    for (const mark of marks) expectLockup(mark.parentElement as HTMLElement);
    expect(within(container).getAllByText('Vellum')).toHaveLength(2);
    expect(images(container)).toEqual([]);
  });

  it('is the mark beside the word on the sign-in screens', () => {
    const { container } = render(<VellumLogo />);

    const [mark] = marksIn(container);
    expectLockup(mark.parentElement as HTMLElement);
    expect(images(container)).toEqual([]);
  });
});
