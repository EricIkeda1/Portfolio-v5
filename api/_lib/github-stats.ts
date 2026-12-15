type GitHubStats = {
  publicRepos: number
  ownRepos: number
  yearsActive: number
  createdAt: string
  languages: { name: string; count: number; percent: number }[]
  updatedAt: string
}

let cached: { expiresAt: number; data: GitHubStats } | null = null
const TTL = 60 * 60 * 1000

export async function readGitHubStats() {
  if (cached && cached.expiresAt > Date.now()) return cached.data

  const token = process.env.GITHUB_TOKEN
  if (!token) throw new Error('GITHUB_TOKEN não configurado no ambiente do servidor.')

  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
  }
  const base = 'https://api.github.com'
  const userResponse = await fetch(`${base}/users/EricIkeda1`, { headers })
  if (!userResponse.ok) throw new Error(`GitHub profile request failed: ${userResponse.status}`)
  const user = await userResponse.json() as { public_repos: number; created_at: string }

  const repos: { fork: boolean; language: string | null; private: boolean }[] = []
  for (let page = 1; page <= 10; page++) {
    const response = await fetch(`${base}/users/EricIkeda1/repos?type=owner&sort=updated&per_page=100&page=${page}`, { headers })
    if (!response.ok) throw new Error(`GitHub repositories request failed: ${response.status}`)
    const batch = await response.json() as typeof repos
    repos.push(...batch.filter(repo => !repo.private))
    if (batch.length < 100) break
  }

  const ownRepos = repos.filter(repo => !repo.fork)
  const counts = new Map<string, number>()
  for (const repo of ownRepos) {
    if (repo.language) counts.set(repo.language, (counts.get(repo.language) || 0) + 1)
  }
  const totalLanguageRepos = [...counts.values()].reduce((sum, count) => sum + count, 0)
  const languages = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, count]) => ({ name, count, percent: totalLanguageRepos ? Math.round(count / totalLanguageRepos * 1000) / 10 : 0 }))

  const createdAt = user.created_at
  const created = new Date(createdAt)
  const now = new Date()
  const yearsActive = Math.max(0, now.getFullYear() - created.getFullYear() - (now < new Date(now.getFullYear(), created.getMonth(), created.getDate()) ? 1 : 0))
  const data: GitHubStats = {
    publicRepos: user.public_repos,
    ownRepos: ownRepos.length,
    yearsActive,
    createdAt,
    languages,
    updatedAt: new Date().toISOString(),
  }
  cached = { data, expiresAt: Date.now() + TTL }
  return data
}
