import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { execSync } from 'node:child_process'

// Commit the build was made from, shown in the footer. Hosted CI/CD platforms
// expose it as an env var; local builds (`yarn run deploy`) ask git directly.
const COMMIT_ENV_VARS = [
  'COMMIT_SHA',
  'GITHUB_SHA',
  'VERCEL_GIT_COMMIT_SHA',
  'CF_PAGES_COMMIT_SHA',
  'COMMIT_REF', // Netlify
  'CI_COMMIT_SHA', // GitLab
  'RENDER_GIT_COMMIT',
  'RAILWAY_GIT_COMMIT_SHA',
  'SOURCE_VERSION', // Heroku
  'BITBUCKET_COMMIT',
  'CIRCLE_SHA1',
  'GIT_COMMIT' // Jenkins
]

const git = (command) => {
  try {
    return execSync(`git ${command}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return ''
  }
}

const resolveCommit = () => {
  const fromEnv = COMMIT_ENV_VARS.map((name) => process.env[name]).find(Boolean)
  if (fromEnv) return { sha: fromEnv, dirty: false }

  const sha = git('rev-parse HEAD')
  return { sha, dirty: sha !== '' && git('status --porcelain') !== '' }
}

export default defineConfig({
  plugins: [react()],
  define: {
    __COMMIT__: JSON.stringify(resolveCommit())
  },
  resolve: {
    alias: {
      // rss-parser (via xml2js) extends Node's EventEmitter. Vite otherwise
      // externalizes the `events` builtin to an empty stub in the browser
      // build, so `Parser.reset()` crashes with
      // "this.removeAllListeners is not a function". Point it at a real
      // browser implementation instead.
      events: 'events'
    }
  },
  build: {
    outDir: 'dist'
  },
  test: {
    environment: 'node',
    globals: true,
    setupFiles: './test/setup.js',
    include: ['test/**/*.test.js']
  }
})
