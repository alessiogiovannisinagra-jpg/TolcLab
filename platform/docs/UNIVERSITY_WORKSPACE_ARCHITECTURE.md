# TolcLab — University Workspace Architecture

Status: architecture proposal based on the production code and Supabase schema audited on 2026-12-17. This document does not apply database migrations or change the live application.

## Product direction

TolcLab is a universal university workspace: one coherent environment for learning, practice, writing, research, planning, and academic career tracking. It must adapt its tools and subject content to the student's institution, degree programme, disciplines, and study needs.

Principles:
- One source of truth for each piece of student data.
- Practice belongs to learning: exercises and simulations are available inside each subject, with a global "continue practice" entry point rather than a duplicate top-level destination.
- Library content is reached in context (subject → topic → resource); personal saved resources remain available from a unified personal materials area.
- Academic career metrics are calculated from recorded exams and credits, never from placeholders or inferred values.
- Tools are real, persistent, accessible, and appropriate to the student's field; hide or de-emphasize irrelevant specialist tools.
- Preserve authentication, user-owned data, RLS, existing TOLC question banks, simulation history, and legacy tables during migration.

## Target navigation

Primary navigation:
1. Home — concise daily overview, continue learning, next deadlines, recent work.
2. Il mio percorso — academic profile, degree plan, exam records, grades, CFU, weighted/arithmetic average, career progress, semester history.
3. Area Studio — the central workspace.
4. Profilo — account, preferences, accessibility, privacy, subscription.

Remove as separate primary destinations:
- Biblioteca: move catalog/materials into Area Studio and subject pages. Keep saved links/files in a unified personal materials library.
- Esercitati: integrate practice into each subject and topic; keep global quick-start entry points in Area Studio.
- Progressi: divide academic results into Il mio percorso and learning activity insights into Home/subject context. Avoid a duplicate Progressi destination.

## Area Studio information architecture

Area Studio landing:
- Continue where I left off (last subject/topic/note/activity, based on actual events).
- My subjects, sourced from the student's verified/imported plan or manually added disciplines.
- Recent notes and resources.
- Quick access to universal tools.
- Upcoming study tasks only when the student has actually created them.

Subject workspace:
- Overview and syllabus/topics.
- Lessons and materials.
- Practice: topic exercises, quizzes, guided work, and full simulations when a real question set exists.
- Subject notes and linked Quaderno pages.
- Review queue based on actual wrong answers or student-tagged topics.
- Subject activity history.

Quaderno:
- A real notebook, not a title + plain-text form.
- Multiple notebooks/pages, title, rich text, headings, lists, links, tables, code/math blocks where relevant.
- Organize by subject/topic but also allow uncategorized personal notes.
- Autosave with visible save state and conflict-safe updates.
- Search, duplicate, move, archive, delete with confirmation.
- Export one page or selected/all pages to a well-formatted PDF. PDF export must preserve mathematical notation and page breaks as far as practical.
- Store note content per authenticated user; never use shared/public note records.

Tools catalogue:
- Universal: notebook, scientific calculator, unit converter, Pomodoro/timer, calendar/task planner, flashcards/spaced repetition, concept maps, glossary, document/PDF reader, citation/bibliography manager, tables/spreadsheets.
- Field-specific, surfaced contextually: formula/graphing/programming tools for STEM; citation/case briefs for law; statistical tools for social sciences/economics; anatomy/terminology study aids for health sciences; language/text analysis for humanities; drawing/diagram tools for architecture/design.
- Do not claim a specialist tool is active until it has a working implementation and tested data flow.

## Academic career data model (target)

The existing learning profile and subject plan are useful foundations but are not yet a complete academic transcript. The current subject model stores subject name, semester, optional CFU, status, and notes; it does not store exam attempts or grades.

Before implementing career metrics, design normalized records:
- academic_programs: user-owned institution, degree, curriculum, academic year, total planned CFU, official grading scale and programme metadata.
- academic_subjects: programme-linked subjects, code, name, semester/year, CFU, category, required/optional status.
- exam_attempts: subject, date, grade, passed/failed/withdrawn status, CFU awarded, honours flag, notes; support multiple attempts without silently overwriting history.
- Calculations: weighted average uses passed graded exams and awarded CFU; arithmetic average uses passed graded exams; acquired CFU sum awarded credits; completion percentage uses a known total CFU only. Degree estimate is explicitly labelled as a base estimate and must support programme-specific rules/bonus configuration. Missing data displays "non disponibile", never zero or fabricated values.
- Import/verification provenance must be stored; scraped or user-imported plans remain unverified until confirmed.

## Current implementation audit (2026-12-17)

Repository: alessiogiovannisinagra-jpg/TolcLab, production branch main, Next.js app under platform/, deployed from Railway service tolclab-web.

Existing primary navigation in platform/app/page.tsx: Overview, Il mio percorso, Biblioteca, Area Studio, Esercitati, Progressi. There are also Settings and ATENA.

Existing workspaces:
- study-tools-workspace.tsx: tabs for Agenda, Obiettivi, Quaderno, Da ripassare, Sessione. Quaderno currently stores a title and plain text body in a generic JSON content field; it is not a full editor and has no PDF export.
- library-workspace.tsx: personal saved URL bookmarks are persisted; the catalogue is an empty placeholder; AI discovery is disabled; file upload is not implemented.
- practice-workspace.tsx: mode selection UI only. It explicitly says the exercise engine and content linking are not active. The new platform page does not currently invoke the legacy simulation engine.
- progress-workspace.tsx: derives counts from subject status and minutes from recorded sessions. It is not a university transcript and cannot calculate grades or weighted averages.
- study-plan-workspace.tsx: searches/imports degree plan data and saves subjects to the learning profile. Subject records currently have name, semester, optional CFU, status, notes, but no grade/attempt relation.
- ATENA has a persisted conversation history and supports image/PDF attachments in chat.

Current production Supabase project TolcLab-Production is healthy. Audited public tables include:
- learning_profiles
- learning_profile_subjects
- tutor_conversations
- library_bookmarks
- learning_activity_events
- study_tools_items

RLS is enabled on all six listed tables. study_tools_items currently supports generic item types (agenda, goal, flashcard, note, exam, session). learning_activity_events records tutor messages, study sessions, saved resources, and subject status changes. Existing migration history includes learning profile, learning path, and study tools workspace migrations.

## Implemented in this first UI pass

- Primary navigation consolidated to Home, Il mio percorso, and Area Studio; account/settings and ATENA remain accessible.
- Biblioteca materials and practice are now nested inside Area Studio rather than separate primary destinations. Their current feature limitations remain visible and are not represented as working features.
- Added a dedicated Quaderno workspace using the authenticated study-tools API: list/search notes, create, edit, delete, associate a subject, and use the browser print dialog to save/export the selected note as PDF.
- Existing notes remain in study_tools_items and are read by the new Quaderno; no destructive migration was performed.
- Added a modular tools catalogue. Tools marked "Da sviluppare" are intentionally labelled as not yet available.

## Delivery sequence

1. Foundation and safe consolidation: map all current routes, APIs, schemas, legacy simulation assets, and data ownership; define redirect/compatibility behaviour before removing navigation items.
2. Navigation + Area Studio shell: replace duplicate top-level Library/Practice/Progress destinations with the target structure while preserving access to existing functionality during transition.
3. Subject workspaces: connect programme subjects to topic/material/practice/note contexts; only expose content that actually exists.
4. Quaderno v2: implement dedicated notes persistence, rich editor, autosave, search, subject links, and PDF export; migrate existing plain-text notes without data loss.
5. Practice integration: connect real question banks and simulations; persist attempts and per-question outcomes; make review suggestions evidence-based.
6. Tools framework: ship tested universal tools first, then faculty-specific tools as optional modules.
7. Academic transcript: add exam-attempt model and real calculations, then merge academic results into Il mio percorso.
8. QA and rollout: test account isolation, RLS, migrations, data migration, mobile layout, accessibility, export, and existing legacy flows before production deployment.

## Non-negotiable safeguards

- No production schema changes until the migration plan and data backfill are reviewed.
- Never delete or overwrite existing student records as part of navigation redesign.
- Every user-owned API must authenticate and scope all reads/writes by the authenticated user; RLS remains enabled.
- No fake sample values in production UI. Empty states must say what data is missing.
- Keep the existing app deployable at every phase; use feature branches and preview checks before merging.
