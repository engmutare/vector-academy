# Deployment

Pushing to this repo deploys automatically via GitHub Actions
(`.github/workflows/vercel-deploy.yml`):

- `main` -> production
- any other branch -> preview deployment (URL in the workflow run summary)
- `redesign/job-first-v1` also updates the public pilot link
  https://vector-academy-git-redesign-job-first-v1-ami-group.vercel.app

Why not Vercel's Git integration? The Vercel team is on the Hobby plan,
which only deploys private-repo commits authored by the team owner.
Collaborator commits get blocked unless every collaborator has a paid
Vercel seat. Deploying from GitHub Actions under the owner's token avoids
that: anyone with write access to this repo can deploy by pushing, with no
Vercel account and no approval step. Fork pull requests do not receive the
secret, so they cannot deploy.

## One-time setup (repo owner only)

1. Create a Vercel token: https://vercel.com/account/settings/tokens
   (scope: AMI Group team; name it `vector-academy-github-actions`).
2. Add it to GitHub: repo **Settings -> Secrets and variables -> Actions ->
   New repository secret**, name `VERCEL_TOKEN`, value = the token.
3. Re-run the latest "Deploy to Vercel" workflow run (or push any commit)
   and confirm it goes green and prints a deployment URL.
4. Only after that first green run, turn off Vercel's Git auto-deploy so
   pushes don't deploy twice and collaborator pushes don't show blocked
   Vercel checks: add `"git": { "deploymentEnabled": false }` to
   `vercel.json` on `main` and on `redesign/job-first-v1`.

Never commit the token to the repo or paste it in chat/issues. If it leaks,
revoke it at the tokens page above and repeat steps 1-2.
