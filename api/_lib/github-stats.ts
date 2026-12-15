type GitHubStats = {
  publicRepos: number
  ownRepos: number
  languageCount: number
  yearsActive: number
  createdAt: string
  languages: { name: string; count: number; percent: number }[]
  updatedAt: string
}

let cached: { expiresAt: number; data: GitHubStats } | null = null
const TTL = 24 * 60 * 60 * 1000
const API = 'https://api.github.com'
const headers = {
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
}

type GitHubUser = { public_repos: number; created_at: string }
type GitHubRepo = { fork: boolean; language: string | null }

async function githubJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { headers })
  if (!response.ok) {
    if (response.status === 403 || response.status === 429) {
      throw new Error('Limite público da API do GitHub atingido.')
    }
    throw new Error(`GitHub API request failed: ${response.status}`)
  }
  return response.json() as Promise<T>
}

export async function readGitHubStats(): Promise<GitHubStats> {
  if (cached && cached.expiresAt > Date.now()) return cached.data

  const [user, firstPage] = await Promise.all([
    githubJson<GitHubUser>(`${API}/users/EricIkeda1`),
    githubJson<GitHubRepo[]>(`${API}/users/EricIkeda1/repos?per_page=100&sort=updated`),
  ])

  const repos = [...firstPage]
  // Fetch additional pages only if the account has more than 100 public repositories.
  for (let page = 2; repos.length < user.public_repos; page++) {
    const next = await githubJson<GitHubRepo[]>(
      `${API}/users/EricIkeda1/repos?per_page=100&sort=updated&page=${page}`,
    )
    if (!next.length) break
    repos.push(...next)
  }

  const ownRepos = repos.filter(repo => !repo.fork)
  const languageCounts = new Map<string, number>()
  for (const repo of repos) {
    if (repo.language) {
      languageCounts.set(repo.language, (languageCounts.get(repo.language) || 0) + 1)
    }
  }

  const totalLanguageRepos = [...languageCounts.values()].reduce((sum, count) => sum + count, 0)
  const languages = [...languageCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, count]) => ({
      name,
      count,
      percent: totalLanguageRepos ? Math.round(count / totalLanguageRepos * 1000) / 10 : 0,
    }))

  const createdAt = user.created_at
  const created = new Date(createdAt)
  const now = new Date()
  const yearsActive = Math.max(
    0,
    now.getFullYear() - created.getFullYear() -
      (now < new Date(now.getFullYear(), created.getMonth(), created.getDate()) ? 1 : 0),
  )

  const data: GitHubStats = {
    publicRepos: user.public_repos,
    ownRepos: ownRepos.length,
    languageCount: languageCounts.size,
    yearsActive,
    createdAt,
    languages,
    updatedAt: new Date().toISOString(),
  }

  cached = { data, expiresAt: Date.now() + TTL }
  return data
}
