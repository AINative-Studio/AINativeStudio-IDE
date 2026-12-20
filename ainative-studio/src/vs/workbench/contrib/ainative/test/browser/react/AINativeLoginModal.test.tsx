/*---------------------------------------------------------------------------------------------
 *  Copyright 2025 AINative Studio. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE.txt for more information.
 *--------------------------------------------------------------------------------------------*/

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AINativeLoginModal } from '../../../browser/react/src/ainative-settings-tsx/AINativeLoginModal';

// The component resolves its services via useAccessor().get('IAINativeAuthService' |
// 'IGitHubOAuthService'), not a useAINativeAuth() hook - these mocks mirror the real
// DI shape (see Settings.test.tsx for the established pattern) rather than an API the
// component doesn't actually call.
const mockLogin = vi.fn();
const mockSetSession = vi.fn();
const mockInitiateOAuthFlow = vi.fn();
let onDidCompleteAuthHandler: ((result: any) => void) | undefined;
const mockOnDidCompleteAuth = vi.fn((handler: (result: any) => void) => {
	onDidCompleteAuthHandler = handler;
	return { dispose: vi.fn() };
});

const mockAccessor = {
	get: vi.fn((service: string) => {
		const services: Record<string, any> = {
			IAINativeAuthService: { login: mockLogin, setSession: mockSetSession },
			IGitHubOAuthService: {
				initiateOAuthFlow: mockInitiateOAuthFlow,
				onDidCompleteAuth: mockOnDidCompleteAuth,
			},
		};
		return services[service];
	}),
};

vi.mock('../../../browser/react/src/util/services', () => ({
	useAccessor: () => mockAccessor,
}));

describe('AINativeLoginModal', () => {
	const mockOnClose = vi.fn();
	const mockOnSuccess = vi.fn();

	beforeEach(() => {
		vi.clearAllMocks();
		onDidCompleteAuthHandler = undefined;
		mockInitiateOAuthFlow.mockResolvedValue({ authUrl: 'https://github.com/login/oauth/authorize?x=1', state: 'abc' });
	});

	it('should render login form', () => {
		render(<AINativeLoginModal onClose={mockOnClose} onSuccess={mockOnSuccess} />);

		expect(screen.getByText('Sign In to AINative Cloud')).toBeInTheDocument();
		expect(screen.getByPlaceholderText('you@example.com')).toBeInTheDocument();
		expect(screen.getByPlaceholderText('••••••••')).toBeInTheDocument();
		expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
	});

	it('should validate email format', async () => {
		render(<AINativeLoginModal onClose={mockOnClose} onSuccess={mockOnSuccess} />);

		fireEvent.change(screen.getByPlaceholderText('you@example.com'), { target: { value: 'invalid-email' } });
		fireEvent.change(screen.getByPlaceholderText('••••••••'), { target: { value: 'password123' } });
		fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

		await waitFor(() => {
			expect(screen.getByText('Invalid email format')).toBeInTheDocument();
		});
		expect(mockLogin).not.toHaveBeenCalled();
	});

	it('should validate password minimum length', async () => {
		render(<AINativeLoginModal onClose={mockOnClose} onSuccess={mockOnSuccess} />);

		fireEvent.change(screen.getByPlaceholderText('you@example.com'), { target: { value: 'test@example.com' } });
		fireEvent.change(screen.getByPlaceholderText('••••••••'), { target: { value: 'short' } });
		fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

		await waitFor(() => {
			expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument();
		});
		expect(mockLogin).not.toHaveBeenCalled();
	});

	it('should call authService.login() on submit with the typed credentials', async () => {
		mockLogin.mockResolvedValue({ success: true });

		render(<AINativeLoginModal onClose={mockOnClose} onSuccess={mockOnSuccess} />);

		fireEvent.change(screen.getByPlaceholderText('you@example.com'), { target: { value: 'test@example.com' } });
		fireEvent.change(screen.getByPlaceholderText('••••••••'), { target: { value: 'password123' } });
		fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

		await waitFor(() => {
			expect(mockLogin).toHaveBeenCalledWith('test@example.com', 'password123');
		});
	});

	it('should display error message on failed login', async () => {
		mockLogin.mockResolvedValue({ success: false, error: { message: 'Invalid credentials' } });

		render(<AINativeLoginModal onClose={mockOnClose} onSuccess={mockOnSuccess} />);

		fireEvent.change(screen.getByPlaceholderText('you@example.com'), { target: { value: 'test@example.com' } });
		fireEvent.change(screen.getByPlaceholderText('••••••••'), { target: { value: 'password123' } });
		fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

		await waitFor(() => {
			expect(screen.getByText('Invalid credentials')).toBeInTheDocument();
		});
		expect(mockOnSuccess).not.toHaveBeenCalled();
	});

	it('should close modal on successful login', async () => {
		mockLogin.mockResolvedValue({ success: true });

		render(<AINativeLoginModal onClose={mockOnClose} onSuccess={mockOnSuccess} />);

		fireEvent.change(screen.getByPlaceholderText('you@example.com'), { target: { value: 'test@example.com' } });
		fireEvent.change(screen.getByPlaceholderText('••••••••'), { target: { value: 'password123' } });
		fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

		await waitFor(() => {
			expect(mockOnSuccess).toHaveBeenCalled();
		});
	});

	it('should close modal on cancel button click', () => {
		render(<AINativeLoginModal onClose={mockOnClose} onSuccess={mockOnSuccess} />);

		fireEvent.click(screen.getByRole('button', { name: 'Close' }));

		expect(mockOnClose).toHaveBeenCalled();
	});

	// Regression coverage for #190: a successful GitHub OAuth callback used to call
	// authService.login('', '') and discard the result, so the real session service
	// was never actually told about the OAuth-issued token - the modal closed as if
	// signed in, but IAINativeSessionAuthService stayed unauthenticated. The fix
	// routes the already-verified token/user into authService.setSession() instead.
	describe('GitHub OAuth completion', () => {
		it('should adopt the OAuth session via setSession(), not login(), on success', async () => {
			render(<AINativeLoginModal onClose={mockOnClose} onSuccess={mockOnSuccess} />);

			fireEvent.click(screen.getByRole('button', { name: /sign in with github/i }));
			await waitFor(() => expect(mockInitiateOAuthFlow).toHaveBeenCalled());

			expect(onDidCompleteAuthHandler).toBeDefined();

			const oauthUser = { id: 'gh-1', email: 'octocat@ainative.studio', name: 'Octocat', role: 'user' };
			onDidCompleteAuthHandler!({
				success: true,
				token: 'gh-access-token',
				refreshToken: 'gh-refresh-token',
				user: oauthUser,
			});

			await waitFor(() => {
				expect(mockSetSession).toHaveBeenCalledWith('gh-access-token', 'gh-refresh-token', oauthUser);
			});
			expect(mockLogin).not.toHaveBeenCalled();
			expect(mockOnSuccess).toHaveBeenCalled();
		});

		it('should show an error and not call setSession/onSuccess when OAuth fails', async () => {
			render(<AINativeLoginModal onClose={mockOnClose} onSuccess={mockOnSuccess} />);

			fireEvent.click(screen.getByRole('button', { name: /sign in with github/i }));
			await waitFor(() => expect(mockInitiateOAuthFlow).toHaveBeenCalled());

			onDidCompleteAuthHandler!({ success: false, error: 'Invalid state token - CSRF protection failed' });

			await waitFor(() => {
				expect(screen.getByText('Invalid state token - CSRF protection failed')).toBeInTheDocument();
			});
			expect(mockSetSession).not.toHaveBeenCalled();
			expect(mockOnSuccess).not.toHaveBeenCalled();
		});
	});
});
