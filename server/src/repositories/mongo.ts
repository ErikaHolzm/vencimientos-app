import mongoose, { Schema, Types } from 'mongoose';
import { DuplicateEmailError } from '../errors';
import { CATEGORIES, type Category, type CodePurpose, type EmailCode, type Reminder, type ReminderInput, type User } from '../types';
import type { NewUser, ReminderRepo, UserRepo } from './types';

// Forma de los documentos tal como los devuelve .lean() (objetos planos).
interface UserLean {
  _id: Types.ObjectId;
  email: string;
  name?: string; // las cuentas creadas antes de pedir el nombre no lo tienen
  passwordHash: string;
  tokenVersion?: number; // las cuentas creadas antes de esta mejora no lo tienen
  emailVerified?: boolean; // ídem: las cuentas anteriores a la verificación no lo tienen
  codes?: Partial<Record<CodePurpose, EmailCode>>;
  createdAt: Date;
}

interface ReminderLean {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  title: string;
  category: Category;
  dueDate: string;
  remindDaysBefore: number[];
  createdAt: Date;
  updatedAt: Date;
}

const codeSchema = new Schema(
  {
    hash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    attempts: { type: Number, default: 0 },
    sentAt: { type: Date, required: true },
  },
  { _id: false },
);

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, trim: true, maxlength: 60, default: '' },
    passwordHash: { type: String, required: true },
    tokenVersion: { type: Number, default: 0 },
    // Sin valor por defecto a propósito: si falta, es una cuenta anterior a la verificación.
    emailVerified: { type: Boolean },
    codes: {
      verify: { type: codeSchema, default: undefined },
      reset: { type: codeSchema, default: undefined },
    },
  },
  { timestamps: true },
);

const reminderSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, required: true, index: true },
    title: { type: String, required: true, maxlength: 120 },
    category: { type: String, required: true, enum: CATEGORIES },
    dueDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    remindDaysBefore: { type: [Number], default: [] },
  },
  { timestamps: true },
);

const UserModel = mongoose.model('User', userSchema);
const ReminderModel = mongoose.model('Reminder', reminderSchema);

/** Crea los índices (por ejemplo el email único) antes de recibir tráfico. */
export async function ensureIndexes(): Promise<void> {
  await Promise.all([UserModel.init(), ReminderModel.init()]);
}

const OBJECT_ID = /^[a-f0-9]{24}$/i;

function isDuplicateKeyError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && (err as { code: unknown }).code === 11000;
}

function toUser(d: UserLean): User {
  return {
    id: d._id.toString(),
    email: d.email,
    name: d.name ?? '',
    passwordHash: d.passwordHash,
    tokenVersion: d.tokenVersion ?? 0,
    emailVerified: d.emailVerified ?? true,
    codes: { ...(d.codes?.verify ? { verify: d.codes.verify } : {}), ...(d.codes?.reset ? { reset: d.codes.reset } : {}) },
    createdAt: d.createdAt,
  };
}

function toReminder(d: ReminderLean): Reminder {
  return {
    id: d._id.toString(),
    userId: d.userId.toString(),
    title: d.title,
    category: d.category,
    dueDate: d.dueDate,
    remindDaysBefore: d.remindDaysBefore,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
  };
}

export class MongoUserRepo implements UserRepo {
  async findById(id: string): Promise<User | null> {
    if (!OBJECT_ID.test(id)) return null;
    const doc = (await UserModel.findById(new Types.ObjectId(id)).lean()) as unknown as UserLean | null;
    return doc ? toUser(doc) : null;
  }

  async revokeTokens(id: string): Promise<void> {
    if (!OBJECT_ID.test(id)) return;
    await UserModel.updateOne({ _id: new Types.ObjectId(id) }, { $inc: { tokenVersion: 1 } });
  }

  async changePassword(id: string, passwordHash: string): Promise<User | null> {
    if (!OBJECT_ID.test(id)) return null;
    const doc = (await UserModel.findOneAndUpdate(
      { _id: new Types.ObjectId(id) },
      { $set: { passwordHash }, $inc: { tokenVersion: 1 } },
      { new: true },
    ).lean()) as unknown as UserLean | null;
    return doc ? toUser(doc) : null;
  }

  async remove(id: string): Promise<boolean> {
    if (!OBJECT_ID.test(id)) return false;
    const res = await UserModel.deleteOne({ _id: new Types.ObjectId(id) });
    return res.deletedCount === 1;
  }

  async updateUnverified(id: string, data: { name: string; passwordHash: string }): Promise<void> {
    if (!OBJECT_ID.test(id)) return;
    await UserModel.updateOne(
      { _id: new Types.ObjectId(id), emailVerified: false },
      { $set: { name: data.name, passwordHash: data.passwordHash } },
    );
  }

  async saveCode(id: string, purpose: CodePurpose, code: EmailCode | null): Promise<void> {
    if (!OBJECT_ID.test(id)) return;
    const field = `codes.${purpose}`;
    await UserModel.updateOne(
      { _id: new Types.ObjectId(id) },
      code ? { $set: { [field]: { ...code } } } : { $unset: { [field]: 1 } },
    );
  }

  async countFailedCode(id: string, purpose: CodePurpose): Promise<void> {
    if (!OBJECT_ID.test(id)) return;
    await UserModel.updateOne({ _id: new Types.ObjectId(id) }, { $inc: { [`codes.${purpose}.attempts`]: 1 } });
  }

  async markEmailVerified(id: string): Promise<User | null> {
    if (!OBJECT_ID.test(id)) return null;
    const doc = (await UserModel.findOneAndUpdate(
      { _id: new Types.ObjectId(id) },
      { $set: { emailVerified: true }, $unset: { 'codes.verify': 1 } },
      { new: true },
    ).lean()) as unknown as UserLean | null;
    return doc ? toUser(doc) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const doc = (await UserModel.findOne({ email }).lean()) as unknown as UserLean | null;
    return doc ? toUser(doc) : null;
  }

  async create(data: NewUser): Promise<User> {
    try {
      const doc = await UserModel.create({
        email: data.email,
        name: data.name,
        passwordHash: data.passwordHash,
        emailVerified: false,
      });
      return toUser(doc.toObject() as unknown as UserLean);
    } catch (err) {
      if (isDuplicateKeyError(err)) throw new DuplicateEmailError();
      throw err;
    }
  }
}

export class MongoReminderRepo implements ReminderRepo {
  async listByUser(userId: string): Promise<Reminder[]> {
    if (!OBJECT_ID.test(userId)) return [];
    const docs = (await ReminderModel.find({ userId: new Types.ObjectId(userId) })
      .sort({ dueDate: 1 })
      .lean()) as unknown as ReminderLean[];
    return docs.map(toReminder);
  }

  async create(userId: string, data: ReminderInput): Promise<Reminder> {
    const doc = await ReminderModel.create({ userId: new Types.ObjectId(userId), ...data });
    return toReminder(doc.toObject() as unknown as ReminderLean);
  }

  async update(userId: string, id: string, data: ReminderInput): Promise<Reminder | null> {
    if (!OBJECT_ID.test(id) || !OBJECT_ID.test(userId)) return null;
    const doc = (await ReminderModel.findOneAndUpdate(
      { _id: new Types.ObjectId(id), userId: new Types.ObjectId(userId) },
      { $set: data },
      { new: true, runValidators: true },
    ).lean()) as unknown as ReminderLean | null;
    return doc ? toReminder(doc) : null;
  }

  async remove(userId: string, id: string): Promise<boolean> {
    if (!OBJECT_ID.test(id) || !OBJECT_ID.test(userId)) return false;
    const res = await ReminderModel.deleteOne({
      _id: new Types.ObjectId(id),
      userId: new Types.ObjectId(userId),
    });
    return res.deletedCount === 1;
  }

  async removeAllByUser(userId: string): Promise<number> {
    if (!OBJECT_ID.test(userId)) return 0;
    const res = await ReminderModel.deleteMany({ userId: new Types.ObjectId(userId) });
    return res.deletedCount;
  }
}
