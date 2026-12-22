import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import SignInPage from './SignInPage';

describe('SignInPage', () => {
  it('renders the sign-in form', () => {
    render(<SignInPage />);
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email address')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
  });
});
