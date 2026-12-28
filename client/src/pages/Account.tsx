import { FormEvent, useState } from 'react';
import { api, User } from '../lib';

export default function Account({ user, setUser }: { user: User | null; setUser: (u: User | null) => void }) {
  const [isNew, setNew] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<User | null>) => {
    setBusy(true); setError('');
    try { setUser(await action()); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const body: Record<string, unknown> = {};
    new FormData(e.currentTarget).forEach((v, k) => { body[k] = v; });
    run(() => api<User>(isNew ? '/auth/register' : '/auth/login', body));
  };
  const field = (name: string, label: string, type = 'text', extra = {}) => (
    <input name={name} type={type} placeholder={label} aria-label={label} required className="border p-3" {...extra} />
  );
  if (user) return (
    <section className="mx-auto max-w-sm px-6 py-12">
      <h1 className="font-display text-3xl">Hi, {user.name}</h1>
      <p className="my-3">{user.email}</p>
      <button disabled={busy} onClick={() => run(() => api<null>('/auth/logout', {}))} className="bg-black px-6 py-3 text-white">Log out</button>
      {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
    </section>
  );
  return (
    <form onSubmit={submit} className="card mx-auto my-12 flex max-w-sm flex-col gap-3">
      <h1 className="font-display text-3xl">{isNew ? 'Create account' : 'Log in'}</h1>
      {isNew && field('name', 'Full name', 'text', { minLength: 2 })}
      {isNew && field('phone', 'Mobile number', 'tel', { pattern: '[6-9][0-9]{9}' })}
      {field('email', 'Email', 'email')}
      {field('password', 'Password (8+ characters)', 'password', { minLength: 8 })}
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <button disabled={busy} className="btn">{busy ? 'Please wait…' : isNew ? 'Register' : 'Log in'}</button>
      <button type="button" onClick={() => { setNew(!isNew); setError(''); }} className="underline">{isNew ? 'I already have an account' : 'Create a new account'}</button>
    </form>
  );
}
