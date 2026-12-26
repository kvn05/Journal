import mongoose, { Schema, Model, Document } from 'mongoose';

export interface IJournalImage {
  publicId: string;
  folder: string;
  format: string;
  width: number;
  height: number;
  createdAt: Date;
}

export interface IJournalEntry extends Document {
  date: string;
  title: string;
  content: string;
  mood: string;
  tags: string[];
  images: IJournalImage[];
  createdAt: Date;
  updatedAt: Date;
}

const JournalImageSchema = new Schema<IJournalImage>(
  {
    publicId: { type: String, required: true, trim: true },
    folder: { type: String, required: true, trim: true },
    format: { type: String, default: 'jpg', trim: true },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const JournalEntrySchema = new Schema<IJournalEntry>(
  {
    date: {
      type: String,
      required: true,
      unique: true,
      index: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    title: {
      type: String,
      default: '',
      trim: true,
      maxlength: 200,
    },
    content: {
      type: String,
      default: '',
      maxlength: 100000,
    },
    mood: {
      type: String,
      default: '',
      trim: true,
      maxlength: 40,
    },
    tags: {
      type: [String],
      default: [],
      index: true,
    },
    images: {
      type: [JournalImageSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    collection: 'journal_entries',
  }
);

// Compound text index for fast keyword & context recall across title, content, and tags
JournalEntrySchema.index(
  { title: 'text', content: 'text', tags: 'text' },
  {
    name: 'journal_text_index',
    weights: {
      title: 10,
      tags: 5,
      content: 1,
    },
    default_language: 'english',
  }
);

const JournalEntry: Model<IJournalEntry> =
  mongoose.models.JournalEntry ||
  mongoose.model<IJournalEntry>('JournalEntry', JournalEntrySchema);

export default JournalEntry;
