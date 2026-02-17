#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  type Tool,
} from "@modelcontextprotocol/sdk/types.js";
import { AsanaClient } from "./asana-client.js";

// ── Config ────────────────────────────────────────────────────
const ASANA_TOKEN = process.env.ASANA_ACCESS_TOKEN;
const DEFAULT_WORKSPACE = process.env.ASANA_DEFAULT_WORKSPACE_GID ?? "";

if (!ASANA_TOKEN) {
  console.error("ASANA_ACCESS_TOKEN environment variable is required");
  process.exit(1);
}

const client = new AsanaClient(ASANA_TOKEN);

// ── Tool Definitions ──────────────────────────────────────────
const tools: Tool[] = [
  // Workspaces
  {
    name: "asana_list_workspaces",
    description: "List all Asana workspaces accessible to the authenticated user",
    inputSchema: { type: "object", properties: {}, required: [] },
  },
  // Users
  {
    name: "asana_get_me",
    description: "Get the current authenticated user's info",
    inputSchema: { type: "object", properties: {}, required: [] },
  },
  {
    name: "asana_list_users",
    description: "List users in a workspace",
    inputSchema: {
      type: "object",
      properties: {
        workspace_gid: { type: "string", description: "Workspace GID (uses default if omitted)" },
      },
    },
  },
  // Projects
  {
    name: "asana_list_projects",
    description: "List projects in a workspace",
    inputSchema: {
      type: "object",
      properties: {
        workspace_gid: { type: "string", description: "Workspace GID (uses default if omitted)" },
        team: { type: "string", description: "Filter by team GID" },
        archived: { type: "boolean", description: "Filter by archived status" },
      },
    },
  },
  {
    name: "asana_get_project",
    description: "Get detailed information about a specific project",
    inputSchema: {
      type: "object",
      properties: {
        project_gid: { type: "string", description: "Project GID" },
      },
      required: ["project_gid"],
    },
  },
  // Sections
  {
    name: "asana_list_sections",
    description: "List sections in a project",
    inputSchema: {
      type: "object",
      properties: {
        project_gid: { type: "string", description: "Project GID" },
      },
      required: ["project_gid"],
    },
  },
  // Tasks
  {
    name: "asana_list_tasks",
    description:
      "List tasks. Provide at least one of: project, section, or (assignee + workspace).",
    inputSchema: {
      type: "object",
      properties: {
        project: { type: "string", description: "Project GID" },
        section: { type: "string", description: "Section GID" },
        assignee: { type: "string", description: "Assignee GID or 'me'" },
        workspace: { type: "string", description: "Workspace GID (required with assignee)" },
        completed_since: {
          type: "string",
          description: "ISO date; only return tasks completed since this date. Use 'now' for incomplete only.",
        },
      },
    },
  },
  {
    name: "asana_get_task",
    description: "Get detailed information about a specific task",
    inputSchema: {
      type: "object",
      properties: {
        task_gid: { type: "string", description: "Task GID" },
      },
      required: ["task_gid"],
    },
  },
  {
    name: "asana_create_task",
    description: "Create a new task in Asana",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string", description: "Task name" },
        notes: { type: "string", description: "Task description (supports rich text)" },
        project: { type: "string", description: "Project GID to add task to" },
        section: { type: "string", description: "Section GID to place task in" },
        assignee: { type: "string", description: "Assignee GID or 'me'" },
        due_on: { type: "string", description: "Due date (YYYY-MM-DD)" },
        parent: { type: "string", description: "Parent task GID (to create subtask)" },
        workspace: { type: "string", description: "Workspace GID (uses default if omitted)" },
      },
      required: ["name"],
    },
  },
  {
    name: "asana_update_task",
    description: "Update an existing task",
    inputSchema: {
      type: "object",
      properties: {
        task_gid: { type: "string", description: "Task GID" },
        name: { type: "string", description: "New name" },
        notes: { type: "string", description: "New description" },
        completed: { type: "boolean", description: "Mark complete/incomplete" },
        assignee: { type: "string", description: "New assignee GID or 'me'" },
        due_on: { type: "string", description: "New due date (YYYY-MM-DD)" },
      },
      required: ["task_gid"],
    },
  },
  {
    name: "asana_delete_task",
    description: "Delete a task permanently",
    inputSchema: {
      type: "object",
      properties: {
        task_gid: { type: "string", description: "Task GID" },
      },
      required: ["task_gid"],
    },
  },
  {
    name: "asana_move_task_to_section",
    description: "Move a task to a different section within a project",
    inputSchema: {
      type: "object",
      properties: {
        task_gid: { type: "string", description: "Task GID" },
        section_gid: { type: "string", description: "Target section GID" },
      },
      required: ["task_gid", "section_gid"],
    },
  },
  // Search
  {
    name: "asana_search_tasks",
    description: "Search for tasks in a workspace by text query",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search text" },
        workspace_gid: { type: "string", description: "Workspace GID (uses default if omitted)" },
        project_gid: { type: "string", description: "Limit search to this project" },
      },
      required: ["query"],
    },
  },
  // Comments
  {
    name: "asana_get_task_stories",
    description: "Get comments and activity on a task",
    inputSchema: {
      type: "object",
      properties: {
        task_gid: { type: "string", description: "Task GID" },
      },
      required: ["task_gid"],
    },
  },
  {
    name: "asana_add_comment",
    description: "Add a comment to a task",
    inputSchema: {
      type: "object",
      properties: {
        task_gid: { type: "string", description: "Task GID" },
        text: { type: "string", description: "Comment text" },
      },
      required: ["task_gid", "text"],
    },
  },
  // Tags
  {
    name: "asana_list_tags",
    description: "List tags in a workspace",
    inputSchema: {
      type: "object",
      properties: {
        workspace_gid: { type: "string", description: "Workspace GID (uses default if omitted)" },
      },
    },
  },
  // Teams
  {
    name: "asana_list_teams",
    description: "List teams in an organization workspace",
    inputSchema: {
      type: "object",
      properties: {
        workspace_gid: { type: "string", description: "Organization/Workspace GID (uses default if omitted)" },
      },
    },
  },
];

// ── Helpers ───────────────────────────────────────────────────
function ws(args: Record<string, unknown>): string {
  return (args.workspace_gid as string) || (args.workspace as string) || DEFAULT_WORKSPACE;
}

function ok(data: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
  };
}

function err(message: string) {
  return {
    isError: true,
    content: [{ type: "text" as const, text: JSON.stringify({ error: message }) }],
  };
}

// ── Handler ───────────────────────────────────────────────────
async function handleTool(
  name: string,
  args: Record<string, unknown>
): Promise<ReturnType<typeof ok>> {
  switch (name) {
    // Workspaces
    case "asana_list_workspaces":
      return ok(await client.getWorkspaces());

    // Users
    case "asana_get_me":
      return ok(await client.getMe());
    case "asana_list_users":
      return ok(await client.getUsers(ws(args)));

    // Projects
    case "asana_list_projects":
      return ok(
        await client.getProjects(ws(args), {
          team: args.team as string | undefined,
          archived: args.archived as boolean | undefined,
        })
      );
    case "asana_get_project":
      return ok(await client.getProject(args.project_gid as string));

    // Sections
    case "asana_list_sections":
      return ok(await client.getSections(args.project_gid as string));

    // Tasks
    case "asana_list_tasks": {
      const workspace = ws(args);
      return ok(
        await client.getTasks({
          project: args.project as string | undefined,
          section: args.section as string | undefined,
          assignee: args.assignee as string | undefined,
          workspace: args.assignee ? workspace : undefined,
          completed_since: args.completed_since as string | undefined,
        })
      );
    }
    case "asana_get_task":
      return ok(await client.getTask(args.task_gid as string));

    case "asana_create_task": {
      const workspace = ws(args);
      const taskData: Parameters<AsanaClient["createTask"]>[0] = {
        name: args.name as string,
        workspace,
      };
      if (args.notes) taskData.notes = args.notes as string;
      if (args.assignee) taskData.assignee = args.assignee as string;
      if (args.due_on) taskData.due_on = args.due_on as string;
      if (args.parent) taskData.parent = args.parent as string;

      if (args.project && args.section) {
        taskData.memberships = [
          { project: args.project as string, section: args.section as string },
        ];
      } else if (args.project) {
        taskData.projects = [args.project as string];
      }

      return ok(await client.createTask(taskData));
    }

    case "asana_update_task": {
      const { task_gid, ...updateFields } = args;
      return ok(
        await client.updateTask(
          task_gid as string,
          updateFields as Parameters<AsanaClient["updateTask"]>[1]
        )
      );
    }

    case "asana_delete_task":
      return ok(await client.deleteTask(args.task_gid as string));

    case "asana_move_task_to_section":
      return ok(
        await client.addTaskToSection(args.section_gid as string, args.task_gid as string)
      );

    // Search
    case "asana_search_tasks":
      return ok(
        await client.searchTasks(ws(args), args.query as string, {
          projectGid: args.project_gid as string | undefined,
        })
      );

    // Stories / Comments
    case "asana_get_task_stories":
      return ok(await client.getTaskStories(args.task_gid as string));
    case "asana_add_comment":
      return ok(await client.addComment(args.task_gid as string, args.text as string));

    // Tags
    case "asana_list_tags":
      return ok(await client.getTags(ws(args)));

    // Teams
    case "asana_list_teams":
      return ok(await client.getTeams(ws(args)));

    default:
      return err(`Unknown tool: ${name}`);
  }
}

// ── Server ────────────────────────────────────────────────────
const server = new Server(
  { name: "mcp-asana", version: "0.1.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools }));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  try {
    return await handleTool(name, (args ?? {}) as Record<string, unknown>);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return err(message);
  }
});

// ── Start ─────────────────────────────────────────────────────
const transport = new StdioServerTransport();
await server.connect(transport);

// Graceful shutdown
process.on("SIGINT", async () => {
  await server.close();
  process.exit(0);
});
process.on("SIGTERM", async () => {
  await server.close();
  process.exit(0);
});
