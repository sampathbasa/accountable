import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Toaster, useToast, type ToastInput } from './Toaster';

/** A button per toast, so a test can raise them as the app would. */
function Raise({ toasts }: { toasts: ToastInput[] }) {
  const toast = useToast();
  return (
    <>
      {toasts.map((t) => (
        <button key={t.message} type="button" onClick={() => toast(t)}>
          Raise {t.message}
        </button>
      ))}
    </>
  );
}

function renderToaster(toasts: ToastInput[]) {
  render(
    <Toaster>
      <Raise toasts={toasts} />
    </Toaster>,
  );
  return userEvent.setup();
}

describe('Toaster', () => {
  it('shows a message until it is closed', async () => {
    const user = renderToaster([{ message: 'Deal saved' }]);
    await user.click(screen.getByRole('button', { name: 'Raise Deal saved' }));
    expect(screen.getByText('Deal saved')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Close message' }));

    await waitFor(() => expect(screen.queryByText('Deal saved')).not.toBeInTheDocument());
  });

  it('closes a message by itself after four seconds', async () => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'],
    });
    try {
      render(
        <Toaster>
          <Raise toasts={[{ message: 'Deal saved' }]} />
        </Toaster>,
      );
      fireEvent.click(screen.getByRole('button', { name: 'Raise Deal saved' }));

      await act(async () => vi.advanceTimersByTime(3500));
      expect(screen.getByText('Deal saved')).toBeInTheDocument();

      await act(async () => vi.advanceTimersByTime(1000));
      expect(screen.queryByText('Deal saved')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('runs a message action and then closes the message', async () => {
    const onClick = vi.fn();
    const user = renderToaster([
      { message: 'Make Ada a customer?', action: { label: 'Make customer', onClick } },
    ]);
    await user.click(screen.getByRole('button', { name: 'Raise Make Ada a customer?' }));

    await user.click(screen.getByRole('button', { name: 'Make customer' }));

    expect(onClick).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.queryByText('Make Ada a customer?')).not.toBeInTheDocument());
  });

  it('shows an error message', async () => {
    const user = renderToaster([{ message: 'Could not save', tone: 'error' }]);
    await user.click(screen.getByRole('button', { name: 'Raise Could not save' }));
    expect(screen.getByText('Could not save')).toBeInTheDocument();
  });

  it('keeps only the four newest messages', async () => {
    const messages = ['One', 'Two', 'Three', 'Four', 'Five'];
    const user = renderToaster(messages.map((message) => ({ message })));
    for (const message of messages) {
      await user.click(screen.getByRole('button', { name: `Raise ${message}` }));
    }
    expect(screen.queryByText('One')).not.toBeInTheDocument();
    for (const message of messages.slice(1)) {
      expect(screen.getByText(message)).toBeInTheDocument();
    }
  });

  it('does nothing when there is no Toaster around', async () => {
    render(<Raise toasts={[{ message: 'Nowhere' }]} />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Raise Nowhere' }));
    expect(screen.queryByText('Nowhere')).not.toBeInTheDocument();
  });
});
