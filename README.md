# mcp-asana

MCP server for Asana. Exposes tasks, projects, sections, comments, tags, teams, and search as MCP tools.

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `ASANA_ACCESS_TOKEN` | Yes | Personal Access Token from [Asana Developer Console](https://app.asana.com/0/developer-console) |
| `ASANA_DEFAULT_WORKSPACE_GID` | No | Default workspace GID. Tools that accept `workspace_gid` fall back to this value. |

## Build

```bash
npm install
npm run build
```

## Configure in Claude Code

Add to `~/.claude/settings.json`:

```json
{
  "mcpServers": {
    "asana": {
      "command": "node",
      "args": ["/absolute/path/to/mcp-asana/dist/index.js"],
      "env": {
        "ASANA_ACCESS_TOKEN": "2/your-token-here",
        "ASANA_DEFAULT_WORKSPACE_GID": "your-workspace-gid"
      }
    }
  }
}
```

Or per-project in `.claude/settings.local.json` with the same structure.

## Available tools

| Tool | Description |
|---|---|
| `asana_list_workspaces` | List accessible workspaces |
| `asana_get_me` | Get current user info |
| `asana_list_users` | List users in a workspace |
| `asana_list_projects` | List projects (filterable by team, archived status) |
| `asana_get_project` | Get project details |
| `asana_list_sections` | List sections in a project |
| `asana_list_tasks` | List tasks by project, section, or assignee |
| `asana_get_task` | Get task details |
| `asana_create_task` | Create a task |
| `asana_update_task` | Update a task |
| `asana_delete_task` | Delete a task |
| `asana_move_task_to_section` | Move task to a section |
| `asana_search_tasks` | Full-text search in a workspace |
| `asana_get_task_stories` | Get task comments/activity |
| `asana_add_comment` | Add comment to a task |
| `asana_list_tags` | List workspace tags |
| `asana_list_teams` | List teams in an organization |

## Development

```bash
npm run dev
```

Runs the server with `tsx` for live TypeScript execution via stdio.
