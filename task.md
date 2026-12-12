# Agent task: contributor history and organization commit identity

## Goal

Investigate the 12 historical commits currently attributed to `piplup7575` and
the repository's organization commit identity. Keep the existing game and
controller code working, and report a safe, reviewable next step.

## Hard boundaries

- Do **not** rewrite or port the game/codebase to another programming language.
- Do **not** edit the shipped Retro Bowl runtime as part of this task.
- Do **not** claim that the organization or its members authored commits that
  were originally made by someone else.
- Do **not** force-push `main`, delete branches, or rewrite published history
  without a backup, an explicit final confirmation from the repository owner,
  and a clear migration plan for open PRs and existing clones.
- Never ask the user to paste a private signing key or token into an issue,
  PR, prompt, or repository file.

## Work

1. Inspect the live default-branch history and verify which commits are
   attributed to `piplup7575`; do not rely on cached contributor counts.
2. Explain that GitHub's contributor list is derived from commit attribution:
   an ordinary PR cannot remove a person from it.
3. If the owner still requests removing that listing, propose an auditable
   history-redaction plan. Any redaction must not transfer authorship to the
   organization or another person. Preserve commit contents, messages, and
   dates where possible, create a recoverable backup, account for every
   rewritten descendant commit, and obtain confirmation before force-pushing.
   If safe redaction cannot be done with available permissions, stop and
   explain the exact blocker instead of claiming success.
4. Separately test a **new, clearly identified** organization-owned bot or
   authorized organization member commit, if the required GitHub account and
   signing credentials are available. Verify its author, committer, signature,
   and GitHub attribution. Do not change old commits to manufacture this test.
   For the requested identity, the expected author is
   `ARJUN-GERALD-RAMACHANDRAN <arjun@ramachandran.xyz>`. Use that identity only
   when the email is verified for the account or bot that is actually making
   the commit. Preserve the existing commit message and all co-author trailers
   when amending an eligible, unmerged commit. For a merged commit, do not
   rewrite it just to test identity; use a new, meaningful change on a separate
   branch instead.
5. If credentials or permissions are missing, provide commands for the owner
   to run locally. Confirm the final commit with
   `git show -s --format='%an <%ae>%n%cn <%ce>%n%B' HEAD` and, when signed,
   `git verify-commit HEAD`. If the signing service rejects the requested
   identity, stop and report that blocker; never bypass signing or
   branch-protection policy.
6. Run relevant repository tests if code is touched. Prefer making no code
   changes for this history/identity task.

## Completion report

Report the verified contributor commits, whether the proposed redaction is
safe and authorized, the result of the separate organization-identity test,
any PR/clone migration impact, and all actions not performed. Be explicit
about whether any remote history was actually rewritten.
