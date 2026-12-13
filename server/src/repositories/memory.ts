import { randomUUID } from 'crypto';
import { DuplicateEmailError } from '../errors';
import type { CodePurpose, EmailCode, Reminder, ReminderInput, User } from '../types';
import type { NewUser, ReminderRepo, UserRepo } from './types';

/** Implementación en memoria: se usa en los tests (rápida y sin base de datos). */
export class InMemoryUserRepo implements UserRepo {
  private readonly users = new Map<string, User>();

  async findByEmail(email: string): Promise<User | null> {
    for (const user of this.users.values()) {
      if (user.email === email) return user;
    }
    return null;
  }

  async create(data: NewUser): Promise<User> {
    if (await this.findByEmail(data.email)) throw new DuplicateEmailError();
    const user: User = {
      id: randomUUID(),
      email: data.email,
      name: data.name,
      passwordHash: data.passwordHash,
      tokenVersion: 0,
      emailVerified: false,
      codes: {},
      createdAt: new Date(),
    };
    this.users.set(user.id, user);
    return user;
  }

  async findById(id: string): Promise<User | null> {
    return this.users.get(id) ?? null;
  }

  private patch(id: string, fn: (user: User) => User): User | null {
    const user = this.users.get(id);
    if (!user) return null;
    const updated = fn(user);
    this.users.set(id, updated);
    return updated;
  }

  async updateUnverified(id: string, data: { name: string; passwordHash: string }): Promise<void> {
    this.patch(id, (u) => (u.emailVerified ? u : { ...u, ...data }));
  }

  async saveCode(id: string, purpose: CodePurpose, code: EmailCode | null): Promise<void> {
    this.patch(id, (u) => {
      const codes = { ...u.codes };
      if (code) codes[purpose] = { ...code };
      else delete codes[purpose];
      return { ...u, codes };
    });
  }

  async countFailedCode(id: string, purpose: CodePurpose): Promise<void> {
    this.patch(id, (u) => {
      const current = u.codes[purpose];
      return current ? { ...u, codes: { ...u.codes, [purpose]: { ...current, attempts: current.attempts + 1 } } } : u;
    });
  }

  async markEmailVerified(id: string): Promise<User | null> {
    return this.patch(id, (u) => {
      const codes = { ...u.codes };
      delete codes.verify;
      return { ...u, emailVerified: true, codes };
    });
  }

  async revokeTokens(id: string): Promise<void> {
    const user = this.users.get(id);
    if (user) this.users.set(id, { ...user, tokenVersion: user.tokenVersion + 1 });
  }

  async changePassword(id: string, passwordHash: string): Promise<User | null> {
    const user = this.users.get(id);
    if (!user) return null;
    const updated: User = { ...user, passwordHash, tokenVersion: user.tokenVersion + 1 };
    this.users.set(id, updated);
    return updated;
  }

  async remove(id: string): Promise<boolean> {
    return this.users.delete(id);
  }
}

export class InMemoryReminderRepo implements ReminderRepo {
  private readonly reminders = new Map<string, Reminder>();

  async listByUser(userId: string): Promise<Reminder[]> {
    return [...this.reminders.values()]
      .filter((r) => r.userId === userId)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }

  async create(userId: string, data: ReminderInput): Promise<Reminder> {
    const now = new Date();
    const reminder: Reminder = { id: randomUUID(), userId, ...data, createdAt: now, updatedAt: now };
    this.reminders.set(reminder.id, reminder);
    return reminder;
  }

  async update(userId: string, id: string, data: ReminderInput): Promise<Reminder | null> {
    const current = this.reminders.get(id);
    if (!current || current.userId !== userId) return null;
    const updated: Reminder = { ...current, ...data, updatedAt: new Date() };
    this.reminders.set(id, updated);
    return updated;
  }

  async remove(userId: string, id: string): Promise<boolean> {
    const current = this.reminders.get(id);
    if (!current || current.userId !== userId) return false;
    return this.reminders.delete(id);
  }

  async removeAllByUser(userId: string): Promise<number> {
    let removed = 0;
    for (const [id, reminder] of this.reminders) {
      if (reminder.userId === userId) {
        this.reminders.delete(id);
        removed++;
      }
    }
    return removed;
  }
}
