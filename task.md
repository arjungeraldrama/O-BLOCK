# Agent task: organization-authored commits and PRs

## Goal

Use the repository owner's authorized organization identity for future commits
and pull requests when that identity is available. Keep the existing game and
controller code working. Explain any platform-enforced identity limits rather
than claiming or fabricating organization authorship.

## Hard boundaries

- Do **not** rewrite or port the game/codebase to another programming language.
- Do **not** edit the shipped Retro Bowl runtime as part of this task.
- Do **not** claim that the organization or its members authored commits that
  were originally made by someone else.
- Do **not** rewrite published history or force-push `main` as a way to make
  old commits appear organization-authored.
- Never ask the user to paste a private signing key or token into an issue,
  PR, prompt, or repository file.

## Work

1. Set the intended Git author defaults to
   `ARJUN-GERALD-RAMACHANDRAN <arjun@ramachandran.xyz>` in the appropriate
   Git config scope. Prefer repo-local config for a repo-only change; use
   `git config --global` only when the owner explicitly requests it. Confirm
   the email is verified on the GitHub account that will author the commits.
2. Before committing, inspect `git var GIT_AUTHOR_IDENT`,
   `git var GIT_COMMITTER_IDENT`, and any `GIT_AUTHOR_*` /
   `GIT_COMMITTER_*` environment overrides. Environment values can supersede
   Git config. Do not claim a config change fixed attribution unless the
   resolved identities and resulting signed commit confirm it.
3. Check which GitHub account `gh auth status` reports. Git config controls
   commit metadata, not the account that authenticates a commit signature or
   opens a PR. Open the PR from the requested organization-owned account or
   authorized organization bot only when the session is actually
   authenticated as that identity and has repository access. Do not try to
   impersonate an organization through `user.name`, email, or PR text.
4. For an Actions-based identity check, use
   `.github/workflows/organization-identity-check.yml`. It is manually
   triggered with `workflow_dispatch`, uses the least permissions it needs,
   records a unique report, and opens a reviewable PR with `GITHUB_TOKEN`.
   Do not trigger automatic README commits on every push. The workflow sets
   the requested author name/email, but the verified email maps to the GitHub
   account that owns it; the PR is opened by `github-actions[bot]`. This checks
   Actions attribution and is not proof that the organization itself is a
   GitHub commit author. Repository settings must allow Actions to create
   pull requests; if this is disabled, report the setting blocker rather than
   substituting a personal access token.
5. For a meaningful new change, verify the commit's author, committer, and
   signature with
   `git show -s --format='%an <%ae>%n%cn <%ce>%n%B' HEAD` and
   `git verify-commit HEAD` when signed. Verify the PR's actual `author` field
   after opening it. Keep all existing co-author trailers accurate.
6. If the environment injects a different identity, the signing service
   rejects the organization identity, or the GitHub account lacks access,
   stop without bypassing those controls. Report the exact mismatch and give
   the owner safe setup steps for an organization-authorized account or bot.
7. Do not amend merged commits merely to change their author. A new PR must
   contain a meaningful change; do not create an empty PR just to test
   identity. Run relevant repository tests if code is touched, and prefer
   documentation-only or no code changes for identity setup.

## Completion report

Report configured and resolved Git identities, the authenticated GitHub
account, the actual commit author/committer/signature and PR author, and any
environment or permission blocker. Clearly say whether work was opened under
the organization-owned repository and whether the PR itself was opened by the
organization-authorized account. Do not imply those are the same thing.
