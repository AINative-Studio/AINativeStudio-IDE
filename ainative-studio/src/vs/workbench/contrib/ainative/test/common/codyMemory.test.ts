/*---------------------------------------------------------------------------------------------
 *  Copyright (c) AINative Studio. All rights reserved.
 *  Licensed under the MIT License.
 *--------------------------------------------------------------------------------------------*/

import { strictEqual, deepStrictEqual } from 'assert';
import { appendMemoryEntryToContent, parseMemoryEntries, CODY_MEMORY_FILE_HEADER } from '../../common/codyMemory.js';

suite('codyMemory (#167 layer 2) - appendMemoryEntryToContent', () => {
	test('creates the header when appending to empty content', () => {
		const result = appendMemoryEntryToContent('', { date: '2026-12-20', text: 'First note.' });
		strictEqual(result.startsWith(CODY_MEMORY_FILE_HEADER.trimEnd()), true);
		strictEqual(result.includes('- [2026-12-20] First note.'), true);
	});

	test('appends after existing content without duplicating the header', () => {
		const withOne = appendMemoryEntryToContent('', { date: '2026-12-20', text: 'First note.' });
		const withTwo = appendMemoryEntryToContent(withOne, { date: '2026-12-21', text: 'Second note.' });

		strictEqual((withTwo.match(/^# Cody's memory/m) || []).length, 1);
		strictEqual(withTwo.includes('- [2026-12-20] First note.'), true);
		strictEqual(withTwo.includes('- [2026-12-21] Second note.'), true);
	});

	test('trims whitespace from the entry text', () => {
		const result = appendMemoryEntryToContent('', { date: '2026-12-20', text: '  padded note  ' });
		strictEqual(result.includes('- [2026-12-20] padded note\n'), true);
	});
});

suite('codyMemory (#167 layer 2) - parseMemoryEntries', () => {
	test('returns empty array for empty content', () => {
		deepStrictEqual(parseMemoryEntries(''), []);
	});

	test('returns empty array for header-only content with no entries', () => {
		deepStrictEqual(parseMemoryEntries(CODY_MEMORY_FILE_HEADER), []);
	});

	test('parses a single entry', () => {
		const content = appendMemoryEntryToContent('', { date: '2026-12-20', text: 'Use pnpm, never npm.' });
		deepStrictEqual(parseMemoryEntries(content), [{ date: '2026-12-20', text: 'Use pnpm, never npm.' }]);
	});

	test('parses multiple entries in append order (oldest first)', () => {
		let content = appendMemoryEntryToContent('', { date: '2026-12-20', text: 'First.' });
		content = appendMemoryEntryToContent(content, { date: '2026-12-21', text: 'Second.' });
		content = appendMemoryEntryToContent(content, { date: '2026-12-22', text: 'Third.' });

		deepStrictEqual(parseMemoryEntries(content), [
			{ date: '2026-12-20', text: 'First.' },
			{ date: '2026-12-21', text: 'Second.' },
			{ date: '2026-12-22', text: 'Third.' },
		]);
	});

	test('skips malformed lines (e.g. a user-edited line without the date-bullet format)', () => {
		const content = `${CODY_MEMORY_FILE_HEADER}\n- [2026-12-20] Real entry.\nSome freeform note the user typed.\n`;
		deepStrictEqual(parseMemoryEntries(content), [{ date: '2026-12-20', text: 'Real entry.' }]);
	});

	test('is a round-trip inverse of appendMemoryEntryToContent for a single entry', () => {
		const entry = { date: '2026-12-20', text: 'Round trip check.' };
		const content = appendMemoryEntryToContent('', entry);
		deepStrictEqual(parseMemoryEntries(content), [entry]);
	});
});
