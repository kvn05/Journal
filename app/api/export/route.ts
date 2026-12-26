import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth';
import { formatLongDate } from '@/lib/dates';
import { connectToDatabase } from '@/lib/mongodb';
import JournalEntry from '@/models/JournalEntry';

export async function GET(request: Request) {
  const authError = await requireApiAuth();
  if (authError) return authError;

  try {
    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const format = searchParams.get('format') === 'markdown' ? 'markdown' : 'json';
    const stamp = new Date().toISOString().slice(0, 10);

    const entries = await JournalEntry.find({})
      .sort({ date: -1 })
      .select('date title content mood tags images createdAt updatedAt -_id')
      .lean();

    if (format === 'markdown') {
      const sections: string[] = [
        '# Folio Personal Daily Journal Backup',
        '',
        `Exported on: ${stamp}`,
        `Total entries: ${entries.length}`,
        '',
        '---',
        '',
      ];

      for (const entry of entries) {
        const heading = entry.title
          ? `## ${entry.date} — ${entry.title}`
          : `## ${entry.date} (${formatLongDate(entry.date)})`;
        sections.push(heading);

        const meta: string[] = [];
        if (entry.mood) meta.push(`**Mood:** ${entry.mood}`);
        if (entry.tags && entry.tags.length > 0) {
          meta.push(`**Tags:** ${entry.tags.map((t) => `#${t}`).join(' ')}`);
        }
        if (entry.images && entry.images.length > 0) {
          meta.push(`**Photos:** ${entry.images.length} private attachment(s)`);
        }
        if (meta.length > 0) {
          sections.push('', meta.join(' · '));
        }

        sections.push('', entry.content || '_No text recorded._');

        if (entry.images && entry.images.length > 0) {
          sections.push('', '### Photo Metadata (Cloudinary `authenticated`)');
          for (const img of entry.images) {
            sections.push(`- \`${img.publicId}\` (${img.format}, ${img.width}×${img.height})`);
          }
        }

        sections.push('', '---', '');
      }

      return new NextResponse(sections.join('\n'), {
        status: 200,
        headers: {
          'Content-Type': 'text/markdown; charset=utf-8',
          'Content-Disposition': `attachment; filename="daily-journal-backup-${stamp}.md"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    const payload = {
      exportedAt: new Date().toISOString(),
      totalEntries: entries.length,
      entries,
    };

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="daily-journal-backup-${stamp}.json"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('GET /api/export error:', error);
    return NextResponse.json({ error: 'Failed to export journal.' }, { status: 500 });
  }
}
