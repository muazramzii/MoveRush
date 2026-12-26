import { ApiError } from '../online/api';
import { button, el } from './dom';
import type { OnlineStrings } from './online-strings';
import type { Strings } from './strings';

export interface Entries {
  readonly username: string;
  readonly password: string;
  readonly displayName: string;
}

export type AccountForm = 'sign-in' | 'register' | 'delete';

/** What went wrong, in the words of the player. */
export function explain(t: OnlineStrings, error: unknown): string {
  const { errors } = t;
  if (!(error instanceof ApiError)) return errors.unknown!;
  if (error.retryAfter > 0) return t.tooMany;
  if (error.failure === 'unreachable') return errors.unreachable!;
  const field = error.fields.find(name => errors[name]);
  return errors[field ?? error.code] ?? errors.unknown!;
}

/** Signing in, a new account, or the end of one. The fields are read once and kept nowhere. */
export function accountScreen(
  t: Strings,
  kind: AccountForm,
  send: (entries: Entries) => Promise<void>,
  other: (() => void) | null,
  back: () => void
): HTMLElement {
  const { online } = t;
  const title = { 'sign-in': online.signIn, register: online.register, delete: online.deleteAccount }[kind];
  const isNew = kind === 'register';
  const problem = el('p', { class: 'notice', attr: { role: 'alert' } });
  problem.hidden = true;
  const field = (name: string, label: string, hint: string, attr: Record<string, string>) => {
    const input = el('input', { attr: { id: name, name, 'aria-describedby': `${name}-hint`, ...attr } });
    return { input, row: el('div', { class: 'field' }, el('label', { attr: { for: name } }, label), input, hint ? el('p', { class: 'small', attr: { id: `${name}-hint` } }, hint) : null) };
  };
  const username = field('username', online.username, isNew ? online.usernameHint : '', { autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', maxlength: '24' });
  const password = field('password', online.password, isNew ? online.passwordHint : '', { type: 'password', autocomplete: isNew ? 'new-password' : 'current-password', maxlength: '128' });
  const name = field('display-name', online.displayName, online.displayNameHint, { autocomplete: 'nickname', maxlength: '20' });
  const press = el('button', { class: `button ${kind === 'delete' ? 'danger' : 'main'}`, attr: { type: 'submit' } }, title);
  let isSending = false;

  const submit = async (event: Event) => {
    event.preventDefault();
    if (isSending) return;
    isSending = true;
    press.textContent = online.sending;
    problem.hidden = true;
    try {
      await send({ username: username.input.value.trim().toLowerCase(), password: password.input.value, displayName: name.input.value.trim() });
    } catch (error) {
      problem.textContent = explain(online, error);
      problem.hidden = false;
    } finally {
      isSending = false;
      press.textContent = title;
    }
  };

  return el(
    'section',
    { class: 'panel', attr: { 'aria-label': title } },
    el('h1', {}, title),
    kind === 'delete' ? el('p', {}, online.deleteHint) : null,
    el(
      'form',
      { attr: { novalidate: true }, on: { submit: event => void submit(event) } },
      kind === 'delete' ? null : username.row,
      password.row,
      isNew ? name.row : null,
      problem,
      press
    ),
    other ? el('div', { class: 'other' }, el('p', { class: 'small' }, isNew ? online.hasAccount : online.noAccount), button(isNew ? online.signIn : online.register, other)) : null,
    button(online.back, back, 'plain back')
  );
}
