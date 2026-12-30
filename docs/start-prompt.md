Aphelion 5 — new session. I am the designer, not a programmer: plain words, short reports.

Repo github.com/templarkun/aphelion5. Work and push only on branch claude/clever-clarke-wis7cf.
Do not open pull requests.

Before anything else:
1. Read CLAUDE.md and docs/next-sessions.md. Do not re-ask anything under "Decisions already
   made".
2. The rules are final. A gap or contradiction goes into docs/open-questions.md and is asked;
   never invent a rule.

Every round:
- Run `npm run check` and `npm run test:ui`; both must pass before you report.
- Then `npm run build:artifact` and republish dist-artifact/aphelion5.html (and the sound files, when its last line says they changed: CLAUDE.md, "Sound files beside the page") to
  https://claude.ai/artifact/Djc1u5gc9DZRsrP2K9kLT2 (same link).
- Test scenarios go in tests/batchN.txt (CHANGED notes on agreed ones); tell me what to copy
  into the claude.ai Project.
- Each report: what changed, which tests pass, open questions, what to copy into the Project.

Files I add (art, data) are uploaded to the branch on GitHub; move them where they belong.

My requests for this round:
