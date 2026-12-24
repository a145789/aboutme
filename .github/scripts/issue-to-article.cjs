const fs = require('node:fs')
const path = require('node:path')

function formatShanghaiDate(isoString) {
  const date = isoString ? new Date(isoString) : new Date()
  const target = Number.isNaN(date.getTime()) ? new Date() : date
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(target)
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]))
  const hour = map.hour === '24' ? '00' : map.hour
  return `${map.year}/${map.month}/${map.day} ${hour}:${map.minute}`
}

module.exports = async ({ github, context, core, exec }) => {
  const issue = context.payload.issue
  const action = context.payload.action
  const { owner, repo } = context.repo
  const title = issue.title || ''
  const body = issue.body || ''
  const issueNumber = issue.number
  const labels = (issue.labels || []).map((label) => label.name)

  console.log(`Processing issue #${issueNumber}: ${title}`)
  console.log(`Issue labels: ${labels.join(', ')}`)

  const validLabels = labels.filter((l) => l === 'blog' || l === 'record')
  const hasSingleValid = validLabels.length === 1 && labels.length === 1
  if (!hasSingleValid) {
    core.notice(
      `Skipping: invalid label state for issue #${issueNumber}. labels=[${labels.join(', ')}], action=${action}`,
    )
    core.setOutput('skip-reason', 'invalid-label-state')
    core.setOutput('issue-number', String(issueNumber))
    return
  }

  const category = validLabels[0]
  const cleanTitle = title.replace(/[<>:"/\\|?*]/g, '').trim()
  if (!cleanTitle) {
    throw new Error('文章标题不能为空或只包含特殊字符')
  }

  const filePath = `src/content/${category}/${cleanTitle}.md`
  const formattedDate = formatShanghaiDate(issue.created_at)
  const articleContent = `---\ndate: ${formattedDate}\n---\n\n${body}\n\n---\n*原文来自 [Issue #${issueNumber}](${issue.html_url})*\n`

  const safeBranchName = cleanTitle
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  const baseBranchName = `article/issue-${issueNumber}-${safeBranchName || 'untitled'}`

  const { data: openPRs } = await github.rest.pulls.list({
    owner,
    repo,
    state: 'open',
    per_page: 100,
  })
  const prPrefix = `article/issue-${issueNumber}-`
  const existingPR = openPRs.find((pr) => pr.head.ref.startsWith(prPrefix))

  async function branchExists(name) {
    const code = await exec.exec('git', ['ls-remote', '--exit-code', 'origin', name], {
      ignoreReturnCode: true,
    })
    return code === 0
  }

  let branchName = existingPR?.head?.ref || baseBranchName
  if (!existingPR) {
    let counter = 1
    while (await branchExists(branchName)) {
      branchName = `${baseBranchName}-${counter++}`
    }
  }

  await exec.exec('git', ['config', 'user.name', 'github-actions[bot]'])
  await exec.exec('git', ['config', 'user.email', 'github-actions[bot]@users.noreply.github.com'])

  await exec.exec('git', ['fetch', 'origin', 'main'])
  await exec.exec('git', ['checkout', 'main'])
  await exec.exec('git', ['pull', 'origin', 'main'])

  if (existingPR) {
    await exec.exec('git', ['fetch', 'origin', branchName])
    await exec.exec('git', ['checkout', branchName])
  } else {
    await exec.exec('git', ['checkout', '-b', branchName])
  }

  const dir = path.dirname(filePath)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(filePath, articleContent, 'utf-8')

  let previousFilePath = null
  if (existingPR && existingPR.body) {
    const match = existingPR.body.match(/文件路径[^`]*`([^`]+)`/)
    if (match && match[1]) previousFilePath = match[1]
  }
  if (previousFilePath && previousFilePath !== filePath && fs.existsSync(previousFilePath)) {
    await exec.exec('git', ['rm', '-f', previousFilePath])
  }

  await exec.exec('git', ['add', filePath])

  const diffCode = await exec.exec('git', ['diff', '--cached', '--quiet'], {
    ignoreReturnCode: true,
  })
  if (diffCode === 0) {
    core.notice(`No changes to commit for issue #${issueNumber}.`)
    return
  }

  const commitMsgPrefix = existingPR ? 'Update' : 'Add'
  await exec.exec('git', [
    'commit',
    '-m',
    `${commitMsgPrefix} article: ${title} (Issue #${issueNumber})`,
  ])
  await exec.exec('git', ['push', 'origin', branchName])

  core.setOutput('branch-name', branchName)
  core.setOutput('file-path', filePath)
  core.setOutput('article-title', title)
  core.setOutput('issue-number', String(issueNumber))
  core.setOutput('article-category', category)

  const prBody = `## ${existingPR ? '新文章更新' : '新文章提交'}

这个 PR 自动${existingPR ? '更新' : '创建'}了来自 Issue #${issueNumber} 的文章。
**Merge will Closes #${issueNumber}**

### 文章信息
- **标题**: ${title}
- **分类**: ${category}
- **来源**: Issue #${issueNumber}
- **文件路径**: \`${filePath}\`

### 审核清单
- [ ] 文章内容格式正确
- [ ] 分类正确（${category}）
- [ ] 合并到 main 分支

---
*这个 PR 是由 GitHub Actions 自动${existingPR ? '更新' : '创建'}的*`

  let pullRequest
  if (existingPR) {
    const { data } = await github.rest.pulls.update({
      owner,
      repo,
      pull_number: existingPR.number,
      title: `📝 Update article: ${title}`,
      body: prBody,
    })
    pullRequest = data
  } else {
    const { data } = await github.rest.pulls.create({
      owner,
      repo,
      title: `📝 Add new article: ${title}`,
      head: branchName,
      base: 'main',
      body: prBody,
    })
    pullRequest = data
  }

  core.setOutput('pull-request-url', pullRequest.html_url)

  await github.rest.issues.createComment({
    owner,
    repo,
    issue_number: issueNumber,
    body: existingPR
      ? `🛠 文章已更新！\n\n**分类**: ${category}\n**文件路径**: \`${filePath}\`\n\n已更新 Pull Request: ${pullRequest.html_url}\n\n请检查并合并到 main 分支。`
      : `🎉 文章已自动创建！\n\n**分类**: ${category}\n**文件路径**: \`${filePath}\`\n\n已创建 Pull Request: ${pullRequest.html_url}\n\n请检查并合并到 main 分支。\n\n感谢你的贡献！ 🚀`,
  })
}
