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
const TTL = 60 * 60 * 1000

export async function readGitHubStats() {
  if (cached && cached.expiresAt > Date.now()) return cached.data

  const token = process.env.GITHUB_TOKEN
  if (!token) throw new Error('GITHUB_TOKEN não configurado no ambiente do servidor.')

  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
  }
  const profileResponse = await fetch('https://api.github.com/users/EricIkeda1', { headers })
  if (!profileResponse.ok) throw new Error(`GitHub profile request failed: ${profileResponse.status}`)
  const user = await profileResponse.json() as { public_repos: number; created_at: string }

  const languageBytes = new Map<string, number>()
  let ownRepos = 0
  let cursor: string | null = null
  let hasNextPage = true
  while (hasNextPage) {
    const query = `query($login:String!,$cursor:String){user(login:$login){repositories(first:100,after:$cursor,ownerAffiliations:OWNER,privacy:PUBLIC,orderBy:{field:UPDATED_AT,direction:DESC}){pageInfo{hasNextPage endCursor}nodes{isFork languages(first:10,orderBy:{field:SIZE,direction:DESC}){edges{size node{name}}}}}}}`
    const response = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers,
      body: JSON.stringify({ query, variables: { login: 'EricIkeda1', cursor } }),
    })
    if (!response.ok) throw new Error(`GitHub GraphQL request failed: ${response.status}`)
    const payload = await response.json() as {
      errors?: { message: string }[]
      data?: { user?: { repositories?: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: { isFork: boolean; languages: { edges: { size: number; node: { name: string } }[] } }[] } }
    }
    if (payload.errors?.length) throw new Error(payload.errors.map(error => error.message).join('; '))
    const connection = payload.data?.user?.repositories
    if (!connection) throw new Error('GitHub não retornou a lista de repositórios.')
    for (const repo of connection.nodes) {
      if (repo.isFork) continue
      ownRepos++
      for (const edge of repo.languages.edges) {
        languageBytes.set(edge.node.name, (languageBytes.get(edge.node.name) || 0) + edge.size)
      }
    }
    hasNextPage = connection.pageInfo.hasNextPage
    cursor = connection.pageInfo.endCursor
  }

  const totalBytes = [...languageBytes.values()].reduce((sum, bytes) => sum + bytes, 0)
  const languages = [...languageBytes.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, bytes]) => ({ name, count: bytes, percent: totalBytes ? Math.round(bytes / totalBytes * 1000) / 10 : 0 }))

  const createdAt = user.created_at
  const created = new Date(createdAt)
  const now = new Date()
  const yearsActive = Math.max(0, now.getFullYear() - created.getFullYear() - (now < new Date(now.getFullYear(), created.getMonth(), created.getDate()) ? 1 : 0))
  const data: GitHubStats = {
    publicRepos: user.public_repos,
    ownRepos,
    languageCount: languageBytes.size,
    yearsActive,
    createdAt,
    languages,
    updatedAt: new Date().toISOString(),
  }
  cached = { data, expiresAt: Date.now() + TTL }
  return data
}
