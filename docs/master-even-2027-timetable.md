# Even 2027 master timetable

Source: the supplied `JIIT_All_Programmes_Even_2027_Batchwise_Timetables(1).pdf`
(424 pages). The exact PDF is served at `/timetables/even-2027/master.pdf`.
The manifest accounts for every page; each weekly page has a source-preserving,
one-page PDF and a JSON file, fetched on demand. The source contents and appendix
pages remain in the complete PDF; source-labelled shared and ALL class offerings
are also selectable, never compulsory automatically. Non-class blocks are displayed
as notices. Unknown course codes, labels and initials are not expanded by guesswork.

Regenerate from the exact source in the repository root:
`python scripts/import-master-even-2027.py public/timetables/even-2027/master.pdf`
(PyMuPDF required). The importer asserts the printed class-label count for every
weekly page, derives times from grid headers and merged rectangle spans, and
retains overlapping options. It does not claim to resolve the source's year,
semester and enrolment inconsistencies; those require the academic office.
The 62 Semester 8 source is mostly elective sections, not a complete batch roster.
The master is authoritative for unavailable programme/semester combinations.
Faculty initials in the master replace older expanded names where supplied.
The Today cross-batch search, room/teacher indexes and unique profile-batch
fallback use the master rather than the retained older semester-2 library.
Optional room bookings are treated as potentially occupied; room information
is not a guarantee of real-world availability. Ambiguous profile mappings are
not guessed; use the explicit programme picker. The grid preserves its existing
layout, with exact multi-hour duration labels (e.g. 1h 50m instead of 2h).

Existing timetable views and recurring IST calendar export remain in use.
The picker preserves active timetable slots in local history before replacement
and provides the latest previous CSV for manual restore. Selection and backup
keys use the existing personal, authenticated account sync (subject to its size
limit); unsynced data remains local. Account/DB migrations
and historical records are not modified by this PR.

## RAG inspection

`app/api/assistant/rag/route.ts` is a question-only proxy to `RAG_API_URL`.
It does not expose a document upload or indexing API. The master PDF is ready
for a separate authorized RAG ingestion; upload this master and retire the old
Even 2027 partial PDF in the RAG administration UI, then verify sample answers
for both campuses and repeated batch codes. Do not assume the RAG index updates
automatically just because this app ships a PDF.

## Checks

`node --test tests/even-2027-timetable.test.mjs` checks all page records, the
source hash, PDFs, timings, optional overlaps, shared sessions, F31 and IST
calendar export. `e2e/master-even-2027.spec.mjs` exercises the existing picker
on desktop and phone using the repository's Playwright projects. Local browser
execution was attempted but the installed Chromium launcher lacked its binary.
