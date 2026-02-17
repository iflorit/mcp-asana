const BASE_URL = "https://app.asana.com/api/1.0";

export class AsanaClient {
  private token: string;

  constructor(token: string) {
    this.token = token;
  }

  private async request(
    method: string,
    path: string,
    body?: Record<string, unknown>,
    query?: Record<string, string>
  ): Promise<unknown> {
    const url = new URL(`${BASE_URL}${path}`);
    if (query) {
      for (const [k, v] of Object.entries(query)) {
        if (v !== undefined && v !== "") url.searchParams.set(k, v);
      }
    }

    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.token}`,
      Accept: "application/json",
    };

    const opts: RequestInit = { method, headers };

    if (body && (method === "POST" || method === "PUT")) {
      headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify({ data: body });
    }

    const res = await fetch(url.toString(), opts);
    const json = (await res.json()) as Record<string, unknown>;

    if (!res.ok) {
      const errors = json.errors as Array<{ message: string }> | undefined;
      const msg = errors?.[0]?.message ?? res.statusText;
      throw new Error(`Asana API ${res.status}: ${msg}`);
    }

    return json;
  }

  // ── Workspaces ──────────────────────────────────────────────
  async getWorkspaces() {
    return this.request("GET", "/workspaces");
  }

  // ── Users ───────────────────────────────────────────────────
  async getUsers(workspaceGid: string) {
    return this.request("GET", "/users", undefined, {
      workspace: workspaceGid,
      opt_fields: "gid,name,email",
    });
  }

  async getMe() {
    return this.request("GET", "/users/me");
  }

  // ── Projects ────────────────────────────────────────────────
  async getProjects(workspaceGid: string, opts?: { team?: string; archived?: boolean }) {
    const query: Record<string, string> = {
      workspace: workspaceGid,
      opt_fields: "gid,name,color,archived,created_at,modified_at,owner,current_status",
    };
    if (opts?.team) query.team = opts.team;
    if (opts?.archived !== undefined) query.archived = String(opts.archived);
    return this.request("GET", "/projects", undefined, query);
  }

  async getProject(projectGid: string) {
    return this.request("GET", `/projects/${projectGid}`, undefined, {
      opt_fields:
        "gid,name,notes,color,archived,created_at,modified_at,owner,current_status,members,custom_fields",
    });
  }

  // ── Sections ────────────────────────────────────────────────
  async getSections(projectGid: string) {
    return this.request("GET", `/projects/${projectGid}/sections`, undefined, {
      opt_fields: "gid,name,created_at",
    });
  }

  // ── Tasks ───────────────────────────────────────────────────
  async getTasks(opts: {
    project?: string;
    section?: string;
    assignee?: string;
    workspace?: string;
    completed_since?: string;
  }) {
    const query: Record<string, string> = {
      opt_fields:
        "gid,name,completed,assignee,assignee.name,due_on,due_at,created_at,modified_at,notes,memberships.section.name,custom_fields,tags.name",
    };
    if (opts.project) query.project = opts.project;
    if (opts.section) query.section = opts.section;
    if (opts.assignee) query.assignee = opts.assignee;
    if (opts.workspace) query.workspace = opts.workspace;
    if (opts.completed_since) query.completed_since = opts.completed_since;
    return this.request("GET", "/tasks", undefined, query);
  }

  async getTask(taskGid: string) {
    return this.request("GET", `/tasks/${taskGid}`, undefined, {
      opt_fields:
        "gid,name,notes,completed,assignee,assignee.name,due_on,due_at,created_at,modified_at,memberships.project.name,memberships.section.name,parent,dependencies,dependents,custom_fields,tags.name,followers.name",
    });
  }

  async createTask(data: {
    name: string;
    workspace?: string;
    projects?: string[];
    assignee?: string;
    notes?: string;
    due_on?: string;
    parent?: string;
    memberships?: Array<{ project: string; section: string }>;
  }) {
    return this.request("POST", "/tasks", data as unknown as Record<string, unknown>);
  }

  async updateTask(
    taskGid: string,
    data: {
      name?: string;
      notes?: string;
      completed?: boolean;
      assignee?: string;
      due_on?: string;
    }
  ) {
    return this.request("PUT", `/tasks/${taskGid}`, data as unknown as Record<string, unknown>);
  }

  async deleteTask(taskGid: string) {
    return this.request("DELETE", `/tasks/${taskGid}`);
  }

  async addTaskToSection(sectionGid: string, taskGid: string) {
    return this.request("POST", `/sections/${sectionGid}/addTask`, { task: taskGid });
  }

  // ── Search ──────────────────────────────────────────────────
  async searchTasks(workspaceGid: string, query: string, opts?: { projectGid?: string }) {
    const params: Record<string, string> = {
      "text": query,
      "opt_fields":
        "gid,name,completed,assignee.name,due_on,notes,memberships.project.name",
    };
    if (opts?.projectGid) params["projects.any"] = opts.projectGid;
    return this.request(
      "GET",
      `/workspaces/${workspaceGid}/tasks/search`,
      undefined,
      params
    );
  }

  // ── Stories / Comments ──────────────────────────────────────
  async getTaskStories(taskGid: string) {
    return this.request("GET", `/tasks/${taskGid}/stories`, undefined, {
      opt_fields: "gid,created_at,created_by.name,text,type,resource_subtype",
    });
  }

  async addComment(taskGid: string, text: string) {
    return this.request("POST", `/tasks/${taskGid}/stories`, { text });
  }

  // ── Tags ────────────────────────────────────────────────────
  async getTags(workspaceGid: string) {
    return this.request("GET", "/tags", undefined, {
      workspace: workspaceGid,
      opt_fields: "gid,name,color",
    });
  }

  // ── Teams ───────────────────────────────────────────────────
  async getTeams(workspaceGid: string) {
    return this.request("GET", `/organizations/${workspaceGid}/teams`, undefined, {
      opt_fields: "gid,name,description",
    });
  }
}
